// A text box for personal details that the browser's autofill does not touch.
//
// Why: in 2026 some versions of Brave close completely when their autofill
// pop-up opens while someone types in a sign-up form (Brave issues 59220, 60005
// and 60019). Autofill looks only at real <input> boxes. This one is an editable
// element that looks and works the same. It also keeps a real name from being
// suggested, or saved by the browser, next to a secret alias.
import { useEffect, useRef } from 'react';

export default function SafeInput({ id, label, hint, value, onChange, maxLength = 120, inputMode, required }) {
  const box = useRef();
  useEffect(() => { if (box.current.textContent !== value) box.current.textContent = value; }, [value]);
  const read = () => {
    const raw = box.current.textContent, text = raw.replace(/[\r\n]+/g, ' ').slice(0, maxLength);
    if (text !== raw) { box.current.textContent = text; const s = getSelection(); s.selectAllChildren(box.current); s.collapseToEnd(); }
    onChange(text);
  };
  const paste = (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/[\r\n]+/g, ' ')); };
  const key = (e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.closest('form')?.requestSubmit(); } };
  return <div className="field"><span id={`${id}-l`} onClick={() => box.current.focus()}>{label}</span>
    <div ref={box} id={id} className="safeinput" contentEditable suppressContentEditableWarning role="textbox" tabIndex={0} aria-labelledby={`${id}-l`} aria-describedby={hint ? `${id}-h` : undefined} aria-required={required} inputMode={inputMode} spellCheck={false} autoCapitalize="none" autoCorrect="off" onInput={read} onPaste={paste} onDrop={(e) => e.preventDefault()} onKeyDown={key} />
    {hint && <small id={`${id}-h`}>{hint}</small>}</div>;
}
// Real <input> boxes get "required" from the browser. Here we check ourselves.
export function firstEmpty(form, fields) {
  for (const [key, id] of fields) if (!form[key]?.trim()) { document.getElementById(id)?.focus(); return true; }
  return false;
}
