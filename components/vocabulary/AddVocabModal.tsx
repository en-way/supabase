"use client";

import { useState } from "react";
import { addVocab } from "@/lib/storage/local";
import { lookupWordAsync } from "@/lib/dictionary";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Field";
import { Modal } from "@/components/ui/Modal";

interface AddVocabModalProps {
  open: boolean;
  onClose: () => void;
}

export function AddVocabModal({ open, onClose }: AddVocabModalProps) {
  const [newWord, setNewWord] = useState("");
  const [newTranslation, setNewTranslation] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const trimmedWord = newWord.trim();
    if (!trimmedWord) return;

    setSubmitting(true);
    try {
      let definition = newTranslation.trim();
      let phonetic = "";

      if (!definition) {
        try {
          const lookup = await lookupWordAsync(trimmedWord);
          if (lookup?.definition && !lookup.isErrorFallback && !lookup.isNotFound) {
            definition = lookup.definition;
            phonetic = lookup.phonetic || "";
          }
        } catch {}
      }

      if (!definition) definition = "自定义词汇";

      addVocab(trimmedWord, definition, phonetic);
      setNewWord("");
      setNewTranslation("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="手动添加生词">
      <form onSubmit={handleManualAdd} className="space-y-3.5">
        <div>
          <label className="block text-xs font-semibold text-fg mb-1">
            英文单词
          </label>
          <Input
            compact
            type="text"
            required
            maxLength={64}
            value={newWord}
            onChange={(e) => setNewWord(e.target.value)}
            placeholder="例如: resilient"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-fg mb-1">
            中文释义（可留空自动识别）
          </label>
          <Input
            compact
            type="text"
            maxLength={500}
            value={newTranslation}
            onChange={(e) => setNewTranslation(e.target.value)}
            placeholder="例如: adj. 有弹性的；能复原的"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" size="sm" loading={submitting}>
            确认添加
          </Button>
        </div>
      </form>
    </Modal>
  );
}
