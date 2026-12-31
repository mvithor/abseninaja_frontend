// Kolom samping dasbor: tenggat terdekat (.wnext) dan kelengkapan dokumen (.wkel).
import PropTypes from 'prop-types';
import Kartu, { TautanKartu } from '../tampilan/Kartu.jsx';
import { Rangka } from '../tampilan/Keadaan.jsx';
import TombolIngatkan from '../pengingat/TombolIngatkan.jsx';
import { tanggalPendek, tenggatTerdekat, terunggah } from './aturanDasborWaka.js';

const IsiTenggat = ({ daftar, kueri, arsip, pengingat }) => {
  if (!kueri.data) {
    if (kueri.isError || kueri.fetchStatus === 'paused') {
      return (
        <>
          <p className="wcat">Tenggat belum bisa dimuat.</p>
          <button type="button" className="dabt lunak" onClick={() => kueri.refetch()}>Coba lagi</button>
        </>
      );
    }
    return <Rangka tinggi={96} />;
  }
  if (!arsip && kueri.data.length === 0) {
    return <p className="wcat">Atur tenggat per jenis agar unggahan guru terkunci otomatis setelah batas waktu.</p>;
  }
  const q = arsip ? null : tenggatTerdekat(daftar);
  if (!q) return <p className="wcat">Tidak ada tenggat yang perlu dikejar.</p>;
  return (
    <>
      <div className="whit">
        {q.tenggat.sisaHari > 0 ? <><b>{q.tenggat.sisaHari}</b><span>hari lagi</span></> : <b>Hari ini</b>}
      </div>
      <p className="wnj">
        <b>{q.label}</b><br />
        {tanggalPendek(q.tenggat.tanggal)}, {q.tenggat.jam}. {terunggah(q.x)} dari {q.x.total} sudah masuk.
      </p>
      {/* 0 = tidak ada sasaran atau pengingat dimatikan: tombol tidak ditawarkan, kecuali sesudah baru dikirim. */}
      {pengingat && q.tenggat.belumDiingatkan !== undefined
        && (q.tenggat.belumDiingatkan > 0 || pengingat.sudah(`jenis:${q.kode}`)) && (
        <TombolIngatkan
          kelas="dabt utama"
          ikon=""
          teks={`Ingatkan ${q.tenggat.belumDiingatkan} guru`}
          teksTerkirim="Pengingat terkirim"
          terkirim={pengingat.sudah(`jenis:${q.kode}`)}
          sibuk={Boolean(pengingat.sedang)}
          onKirim={() => pengingat.kirim({ tanda: `jenis:${q.kode}`, jenis: q.kode })}
        />
      )}
    </>
  );
};
IsiTenggat.propTypes = {
  daftar: PropTypes.array.isRequired, kueri: PropTypes.object.isRequired, arsip: PropTypes.bool, pengingat: PropTypes.object,
};

export const KartuTenggat = ({ daftar, kueri, arsip, diperbarui, pengingat, onSemua }) => (
  <Kartu
    judul="Tenggat terdekat"
    aksi={<TautanKartu onClick={onSemua}>Semua</TautanKartu>}
    kelas="wnext"
    info={{
      teks: daftar.some((q) => q.tenggat?.belumDiingatkan !== undefined)
        ? 'Batas unggah paling dekat yang dokumennya belum lengkap. Pengingat hanya dikirim ke guru yang belum mengunggah.'
        : 'Batas unggah paling dekat yang dokumennya belum lengkap.',
      sumber: 'Pengaturan tenggat perangkat ajar',
      diperbarui,
    }}
  >
    <IsiTenggat daftar={daftar} kueri={kueri} arsip={arsip} pengingat={pengingat} />
  </Kartu>
);
KartuTenggat.propTypes = {
  daftar: PropTypes.array.isRequired, kueri: PropTypes.object.isRequired, arsip: PropTypes.bool,
  diperbarui: PropTypes.string, pengingat: PropTypes.object, onSemua: PropTypes.func.isRequired,
};

const KELILING = 2 * Math.PI * 52;

export const KartuKelengkapan = ({ data, diperbarui, onBukaStatus }) => {
  const r = data.ringkasan;
  const pct = Math.max(0, Math.min(100, data.kelengkapan_persen ?? 0));
  const baris = [
    ['Sudah diunggah', `${terunggah(r)} dari ${r.total}`, ''],
    ['Disetujui', r.disetujui ?? 0, 'disetujui'],
    ['Guru wajib mengumpulkan', data.total_guru ?? 0, ''],
  ];
  return (
    <Kartu
      judul="Kelengkapan dokumen"
      kelas="wkel"
      info={{
        teks: 'Persentase dokumen yang sudah diunggah dari semua dokumen wajib semester ini, yaitu jumlah penugasan dikali '
          + 'jumlah jenis dokumen. Disetujui berarti sudah divalidasi.',
        sumber: 'Penugasan mata pelajaran dan unggahan guru',
        diperbarui,
      }}
    >
      <div className="wkl">
        <div className="wrg">
          <svg viewBox="0 0 128 128" width="128" height="128" role="img" aria-label={`${pct} persen dokumen sudah diunggah`}>
            <circle cx="64" cy="64" r="52" fill="none" stroke="var(--m100)" strokeWidth="14" />
            <circle
              cx="64" cy="64" r="52" fill="none" stroke="var(--m500)" strokeWidth="14"
              strokeDasharray={`${(KELILING * pct) / 100} ${KELILING}`} transform="rotate(-90 64 64)"
            />
          </svg>
          <b>{pct}%</b>
        </div>
        <dl>
          {baris.map(([label, nilai, status]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <button type="button" aria-label={`${label}: ${nilai}. Buka daftar guru`} onClick={() => onBukaStatus(status)}>
                  {nilai}
                </button>
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Kartu>
  );
};
KartuKelengkapan.propTypes = {
  data: PropTypes.object.isRequired, diperbarui: PropTypes.string, onBukaStatus: PropTypes.func.isRequired,
};
