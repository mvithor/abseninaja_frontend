// Kerangka memuat daftar sesi (.sx-sk).
const BARIS = [0, 1, 2, 3, 4, 5];

const KerangkaMuat = () => (
  <section className="sx-card sx-sk" role="status" aria-label="Memuat sesi mengajar">
    <div className="sx-skt" aria-hidden="true"><i /><i /><i /><i /></div>
    {BARIS.map((i) => (
      <div className="sx-skr" key={i} aria-hidden="true">
        <i style={{ width: `${60 + (i % 3) * 14}px` }} />
        <i />
        <i className="sx-w3" />
        <i className="sx-w4" />
      </div>
    ))}
  </section>
);

export default KerangkaMuat;
