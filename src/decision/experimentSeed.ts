import { draftLimits, type DraftInput } from '../quest/draft';

export type ChatExperimentEntry = { fromChat: true; input: DraftInput; entryId: number };

let nextEntryId = 0;

export function makeExperimentEntry(question: string, notes: string, sample = false): ChatExperimentEntry {
  return {
    fromChat: true,
    entryId: ++nextEntryId,
    input: {
      question: question.trim().slice(0, draftLimits.question),
      notes: notes.trim().slice(0, draftLimits.notes),
      fictional: sample,
    },
  };
}
