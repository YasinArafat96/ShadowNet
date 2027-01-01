// A letter in an envelope with a wax seal. mode: "sealing" plays the closing,
// "sealed" stands still, "cracked" breaks the seal and lifts the letter out.
export default function Envelope({ to, from, title, mode = 'sealed', onClick, delay = 0, children }) {
  const Tag = onClick ? 'button' : 'div';
  return <Tag type={onClick ? 'button' : undefined} className={`envelope ${mode}`} style={{ '--wait': `${delay}s` }} onClick={onClick}>
    <span className="env"><i className="back" /><i className="sheet">{Array.from({ length: 5 }, (_, i) => <u key={i} />)}</i><i className="front" /><i className="flap" />
      <svg className="wax left" viewBox="0 0 60 60"><Wax /></svg><svg className="wax right" viewBox="0 0 60 60"><Wax /></svg></span>
    <span className="envname"><strong>{title}</strong><small>{to ? `To ${to}` : `From ${from}`}</small>{children}</span>
  </Tag>;
}
const Wax = () => <><path d="M30 2c7-1 9 5 15 7s11 5 11 12 4 9 1 15-5 6-8 12-9 8-15 9-9 2-15-1-8-7-13-10S2 36 3 29 4 18 9 12 22 3 30 2z" fill="#9c1c15" /><path d="M30 2c7-1 9 5 15 7s11 5 11 12" fill="none" stroke="#ff9d8c" strokeWidth="2" opacity=".6" /><circle cx="30" cy="30" r="18" fill="#7d120c" stroke="#c8443a" strokeWidth="2" /><path d="M30 18l3.4 8 8.6.6-6.6 5.6 2 8.4-7.4-4.5-7.4 4.5 2-8.4-6.6-5.6 8.6-.6z" fill="#c8443a" /></>;
