import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, PencilLine, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { appleSpring, popSpring } from '../motion';
import type { AppLanguage } from '../types';
import { t } from '../i18n';

export interface FluidDialogState {
  type: 'confirm' | 'prompt';
  title: string;
  body?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  initialValue?: string;
  placeholder?: string;
  onConfirm: (value?: string) => void;
}

interface FluidDialogProps {
  dialog: FluidDialogState | null;
  language: AppLanguage;
  onClose: () => void;
}

export function FluidDialog({ dialog, language, onClose }: FluidDialogProps) {
  const [value, setValue] = useState(dialog?.initialValue ?? '');
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setValue(dialog?.initialValue ?? '');
    if (dialog?.type === 'prompt') {
      const timeout = window.setTimeout(() => inputRef.current?.select(), 120);
      return () => window.clearTimeout(timeout);
    }
    if (dialog?.type === 'confirm') cancelRef.current?.focus();
  }, [dialog]);

  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dialog, onClose]);

  return (
    <AnimatePresence>
      {dialog && (
        <motion.div
          className="fluid-dialog-layer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onMouseDown={onClose}
        >
          <motion.section
            className={`fluid-dialog-card ${dialog.danger ? 'is-danger' : ''}`}
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.975 }}
            transition={appleSpring}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header>
              <motion.span
                className="fluid-dialog-icon"
                initial={{ scale: 0.6, rotate: -8 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={popSpring}
              >
                {dialog.type === 'prompt' ? <PencilLine size={20} /> : <AlertTriangle size={20} />}
              </motion.span>
              <button onClick={onClose} aria-label={t(language, 'close')}><X size={17} /></button>
            </header>
            <div className="fluid-dialog-copy">
              <h2>{dialog.title}</h2>
              {dialog.body && <p>{dialog.body}</p>}
            </div>
            {dialog.type === 'prompt' && (
              <label className="fluid-dialog-input">
                <input
                  ref={inputRef}
                  value={value}
                  placeholder={dialog.placeholder}
                  onChange={(event) => setValue(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || event.nativeEvent.isComposing || !value.trim()) return;
                    event.preventDefault();
                    dialog.onConfirm(value.trim());
                    onClose();
                  }}
                />
              </label>
            )}
            <footer>
              <motion.button type="button" ref={cancelRef} className="dialog-cancel" onClick={onClose} whileTap={{ scale: 0.96 }}>
                {dialog.cancelLabel ?? t(language, 'cancel')}
              </motion.button>
              <motion.button
                className={dialog.danger ? 'dialog-confirm is-danger' : 'dialog-confirm'}
                disabled={dialog.type === 'prompt' && !value.trim()}
                onClick={() => {
                  dialog.onConfirm(dialog.type === 'prompt' ? value.trim() : undefined);
                  onClose();
                }}
                whileTap={{ scale: 0.96 }}
              >
                {dialog.confirmLabel ?? t(language, 'save')}
              </motion.button>
            </footer>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
