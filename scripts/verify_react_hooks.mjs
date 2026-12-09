#!/usr/bin/env node
/**
 * scripts/verify_react_hooks.mjs
 *
 * Zero-dependency TypeScript AST static gate enforcing React Rules of Hooks across
 * app/, components/, and hooks/:
 *   1. No hook (`use*`) called after any top-level early `return` inside a component or custom hook.
 *   2. No hook (`use*`) called conditionally inside `if`, loops, `switch`, ternary branches,
 *      or short-circuit right-hand expressions (`&&`, `||`, `??`).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const SCAN_DIRS = ["app", "components", "hooks"];
const HOOK_RE = /^use[A-Z0-9_]/;
const COMPONENT_OR_HOOK_RE = /^(?:[A-Z]|use[A-Z0-9_])/;

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, out);
    } else if (/\.(?:ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

function getHookCallName(node) {
  if (!ts.isCallExpression(node)) return null;
  let name = "";
  if (ts.isIdentifier(node.expression)) {
    name = node.expression.text;
  } else if (ts.isPropertyAccessExpression(node.expression)) {
    name = node.expression.name.text;
  }
  return HOOK_RE.test(name) ? name : null;
}

function statementContainsReturn(stmt) {
  if (!stmt) return false;
  if (ts.isReturnStatement(stmt)) return true;
  if (ts.isBlock(stmt)) {
    return stmt.statements.some((child) => statementContainsReturn(child));
  }
  if (ts.isIfStatement(stmt)) {
    return (
      statementContainsReturn(stmt.thenStatement) ||
      statementContainsReturn(stmt.elseStatement)
    );
  }
  return false;
}

function getEnclosingFunctionName(fnNode) {
  if (fnNode.name && ts.isIdentifier(fnNode.name)) {
    return fnNode.name.text;
  }
  const parent = fnNode.parent;
  if (parent && ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
    return parent.name.text;
  }
  if (
    parent &&
    ts.isCallExpression(parent) &&
    parent.parent &&
    ts.isVariableDeclaration(parent.parent) &&
    ts.isIdentifier(parent.parent.name)
  ) {
    // e.g., const Foo = memo(function Foo(...) {}) or forwardRef((...) => {})
    return parent.parent.name.text;
  }
  return "";
}

function auditFunctionBody(fnNode, sourceFile, relPath, violations) {
  if (!fnNode.body || !ts.isBlock(fnNode.body)) return;

  let firstEarlyReturnLine = null;

  for (const stmt of fnNode.body.statements) {
    const isEarlyReturn = statementContainsReturn(stmt);

    // 1. Check hooks called after an earlier return statement
    if (firstEarlyReturnLine !== null) {
      const scanAfterReturn = (node) => {
        if (
          ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isArrowFunction(node)
        ) {
          return;
        }
        const hookName = getHookCallName(node);
        if (hookName) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
          violations.push(
            `${relPath}:${line + 1} — ${hookName}() called after early return at line ${firstEarlyReturnLine}`
          );
        }
        ts.forEachChild(node, scanAfterReturn);
      };
      scanAfterReturn(stmt);
    }

    // 2. Check hooks called conditionally inside branches/loops/short-circuit RHS
    const scanConditional = (node, inConditional) => {
      if (
        ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node)
      ) {
        return;
      }

      if (inConditional) {
        const hookName = getHookCallName(node);
        if (hookName) {
          const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
          violations.push(
            `${relPath}:${line + 1} — ${hookName}() called conditionally inside branch/loop`
          );
        }
      }

      if (ts.isIfStatement(node)) {
        scanConditional(node.expression, inConditional);
        scanConditional(node.thenStatement, true);
        if (node.elseStatement) scanConditional(node.elseStatement, true);
        return;
      }

      if (ts.isConditionalExpression(node)) {
        scanConditional(node.condition, inConditional);
        scanConditional(node.whenTrue, true);
        scanConditional(node.whenFalse, true);
        return;
      }

      if (
        ts.isBinaryExpression(node) &&
        (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ||
          node.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
          node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
      ) {
        scanConditional(node.left, inConditional);
        scanConditional(node.right, true);
        return;
      }

      if (
        ts.isForStatement(node) ||
        ts.isForOfStatement(node) ||
        ts.isForInStatement(node) ||
        ts.isWhileStatement(node) ||
        ts.isDoStatement(node) ||
        ts.isSwitchStatement(node)
      ) {
        ts.forEachChild(node, (child) => scanConditional(child, true));
        return;
      }

      ts.forEachChild(node, (child) => scanConditional(child, inConditional));
    };

    scanConditional(stmt, false);

    if (isEarlyReturn && firstEarlyReturnLine === null) {
      const { line } = sourceFile.getLineAndCharacterOfPosition(stmt.getStart(sourceFile));
      firstEarlyReturnLine = line + 1;
    }
  }
}

const violations = [];
let scannedFiles = 0;

for (const dirName of SCAN_DIRS) {
  const files = walkFiles(path.join(REPO_ROOT, dirName));
  for (const file of files) {
    scannedFiles += 1;
    const text = fs.readFileSync(file, "utf8");
    const relPath = path.relative(REPO_ROOT, file).replace(/\\/g, "/");
    const sf = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
      file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS
    );

    const visit = (node) => {
      if (
        ts.isFunctionDeclaration(node) ||
        ts.isFunctionExpression(node) ||
        ts.isArrowFunction(node)
      ) {
        const fnName = getEnclosingFunctionName(node);
        if (COMPONENT_OR_HOOK_RE.test(fnName)) {
          auditFunctionBody(node, sf, relPath, violations);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
  }
}

if (violations.length > 0) {
  console.error("❌ React Rules-of-Hooks violations detected:");
  for (const v of violations) {
    console.error(`  - ${v}`);
  }
  process.exit(1);
}

console.log(
  `✅ React Rules-of-Hooks AST Gate: ${scannedFiles} TS/TSX files verified (0 hooks after early return, 0 conditional/loop hooks)`
);
