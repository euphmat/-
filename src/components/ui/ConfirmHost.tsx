import { useState } from 'react';
import { Button } from './Button';
import { Modal } from './Modal';
import { useConfirmStore, type ConfirmOptions, type ConfirmResult } from './confirm';

export function ConfirmHost() {
  const current = useConfirmStore((s) => s.current);
  if (!current) return null;
  // key でダイアログごとに入力状態をリセット
  return <ConfirmDialogView key={current.title + (current.defaultChoice ?? '')} {...current} />;
}

function ConfirmDialogView(props: ConfirmOptions & { resolve: (r: ConfirmResult) => void }) {
  const [value, setValue] = useState(props.input?.defaultValue ?? '');
  const [choice, setChoice] = useState(props.defaultChoice ?? props.choices?.[0]?.value);
  const [busy, setBusy] = useState(false);
  const close = (confirmed: boolean) => {
    props.resolve({ confirmed, value, choice });
    useConfirmStore.setState({ current: null });
  };
  const confirm = async () => {
    if (!props.onConfirm) return close(true);
    setBusy(true);
    try {
      await props.onConfirm({ value, choice });
    } finally {
      close(true);
    }
  };
  const invalid = !!props.input?.required && !value.trim();
  return (
    <Modal
      open
      title={props.title}
      onClose={() => {
        if (!busy) close(false);
      }}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={() => close(false)} disabled={busy}>
            {props.cancelLabel ?? 'キャンセル'}
          </button>
          <Button
            className={`btn ${props.danger ? 'btn-danger' : 'btn-primary'}`}
            disabled={invalid}
            onClick={() => void confirm()}
            busy={busy}
            busyLabel={props.busyLabel}
            data-testid="confirm-ok"
          >
            {props.confirmLabel ?? 'OK'}
          </Button>
        </>
      }
    >
      <div className="stack" style={{ gap: 14 }}>
        {props.message && <div style={{ color: 'var(--c-text-2)', whiteSpace: 'pre-line' }}>{props.message}</div>}
        {props.choices && (
          <div className="stack" style={{ gap: 8 }} role="radiogroup">
            {props.choices.map((c) => (
              <label key={c.value} className="radio" style={{ alignItems: 'flex-start' }}>
                <input type="radio" name="confirm-choice" checked={choice === c.value} onChange={() => setChoice(c.value)} disabled={busy} />
                <span>
                  <span style={{ fontWeight: 600 }}>{c.label}</span>
                  {c.description && <span className="muted text-sm" style={{ display: 'block' }}>{c.description}</span>}
                </span>
              </label>
            ))}
          </div>
        )}
        {props.input && (
          <label className="field">
            <span className="field-label">
              {props.input.label}
              {props.input.required && <span className="req">*</span>}
            </span>
            <textarea
              className="textarea"
              rows={3}
              value={value}
              placeholder={props.input.placeholder}
              onChange={(e) => setValue(e.target.value)}
              disabled={busy}
              data-autofocus
            />
          </label>
        )}
      </div>
    </Modal>
  );
}
