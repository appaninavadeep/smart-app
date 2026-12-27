import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MatrixHistoryItem, MatrixLangCode, MatrixSavedVocab, MatrixTone, MatrixVocabItem } from '@/types/matrix';

interface MatrixStoreState {
  history: MatrixHistoryItem[];
  savedVocab: MatrixSavedVocab[];
  addHistory: (entry: {
    sourceText: string;
    translatedText: string;
    sourceLang: MatrixLangCode;
    targetLang: MatrixLangCode;
    pronunciation: string;
    tone: MatrixTone;
    provider: 'ai' | 'gtx';
    vocabulary: MatrixVocabItem[];
  }) => string;
  toggleFavorite: (id: string) => void;
  toggleDailyPractice: (id: string) => void;
  deleteHistory: (id: string) => void;
  clearHistory: () => void;
  saveVocabWord: (item: {
    word: string;
    translated: string;
    pronunciation?: string;
    sourceLang: MatrixLangCode;
    targetLang: MatrixLangCode;
  }) => void;
  removeVocabWord: (id: string) => void;
  hydrateMatrixState: (payload: { history?: MatrixHistoryItem[]; savedVocab?: MatrixSavedVocab[] }) => void;
  resetMatrixState: () => void;
}

const makeId = () => `mx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

export const useMatrixStore = create<MatrixStoreState>()(
  persist(
    (set, get) => ({
      history: [],
      savedVocab: [],

      addHistory: (entry) => {
        const existing = get().history.find(
          (h) =>
            h.sourceText === entry.sourceText &&
            h.targetLang === entry.targetLang &&
            h.tone === entry.tone
        );
        if (existing) {
          set((state) => ({
            history: [
              { ...existing, ...entry, createdAt: new Date().toISOString() },
              ...state.history.filter((h) => h.id !== existing.id),
            ].slice(0, 100),
          }));
          return existing.id;
        }
        const id = makeId();
        const next: MatrixHistoryItem = {
          id,
          ...entry,
          favorite: false,
          savedForDaily: false,
          createdAt: new Date().toISOString(),
        };
        set((state) => ({ history: [next, ...state.history].slice(0, 100) }));
        return id;
      },

      toggleFavorite: (id) =>
        set((state) => ({
          history: state.history.map((h) =>
            h.id === id ? { ...h, favorite: !h.favorite } : h
          ),
        })),

      toggleDailyPractice: (id) =>
        set((state) => ({
          history: state.history.map((h) =>
            h.id === id ? { ...h, savedForDaily: !h.savedForDaily } : h
          ),
        })),

      deleteHistory: (id) =>
        set((state) => ({
          history: state.history.filter((h) => h.id !== id),
        })),

      clearHistory: () => set({ history: [] }),

      saveVocabWord: (item) => {
        const exists = get().savedVocab.some(
          (v) =>
            v.word.toLowerCase() === item.word.toLowerCase() &&
            v.targetLang === item.targetLang
        );
        if (exists) return;
        set((state) => ({
          savedVocab: [
            { id: makeId(), ...item, savedAt: new Date().toISOString() },
            ...state.savedVocab,
          ].slice(0, 300),
        }));
      },

      removeVocabWord: (id) =>
        set((state) => ({
          savedVocab: state.savedVocab.filter((v) => v.id !== id),
        })),

      hydrateMatrixState: (payload) =>
        set({
          history: Array.isArray(payload.history) ? payload.history.slice(0, 100) : [],
          savedVocab: Array.isArray(payload.savedVocab) ? payload.savedVocab.slice(0, 300) : [],
        }),

      resetMatrixState: () => set({ history: [], savedVocab: [] }),
    }),
    {
      name: 'slh-matrix-v1',
    }
  )
);
