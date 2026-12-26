// Kelengkapan isian satu anak: ringkasan, empat bagian yang bisa dibuka, ekskul dari sekolah, dan catatan privasi.
// Pemakai memberi `key` per anak, supaya bagian yang terbuka tidak terbawa ke anak lain.
import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  IconArrowRight, IconCheck, IconChevronDown, IconClock, IconPencil, IconShieldLock, IconUsersGroup,
} from '@tabler/icons-react';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { BAGIAN, BAGIAN_KODE, bagianBerikutnya, ringkasBagian } from 'src/components/wali-data/waliConfig';
import { formatTanggalSimpan, formatWaktu, jawabanBagian, LABEL_STATUS, statusTampil } from './dataAnak';

const TagStatus = ({ keadaan }) => (
  <span className={`tg${keadaan === 'ok' ? ' hadir' : keadaan === 'usang' ? ' telat' : ''}`}>
    {keadaan === 'ok' && <IconCheck size={14} stroke={2.4} aria-hidden="true" />}
    {keadaan === 'usang' && <IconClock size={14} stroke={2} aria-hidden="true" />}
    {LABEL_STATUS[keadaan]}
  </span>
);
TagStatus.propTypes = { keadaan: PropTypes.oneOf(['ok', 'usang', 'kosong']).isRequired };

const RingkasanAnak = ({ anak, data, draf = {}, onBuka }) => {
  const zona = useSchoolTimezone();
  const berikut = bagianBerikutnya(data.status);
  // undefined = belum disentuh: bagian berikutnya terbuka. null = semua ditutup.
  const [dipilih, setDipilih] = useState(undefined);
  const terbuka = dipilih === undefined ? berikut : dipilih;
  const waktu = formatWaktu(data.diperbarui_pada, zona);
  const keterangan = [anak.nis && `NISN ${anak.nis}`, waktu && `Terakhir diperbarui ${waktu}`].filter(Boolean).join(' · ');
  const daftarEkskul = data.ekskul?.daftar;

  return (
    <>
      <section className="datop" aria-labelledby="da-ringkas">
        <div className="datop-t">
          <h2 id="da-ringkas">{berikut ? `${data.bagian_lengkap} dari ${data.total_bagian} bagian lengkap` : 'Semua bagian lengkap'}</h2>
          <p>{berikut ? `Berikutnya: ${BAGIAN[berikut].pendek}. Hanya beberapa menit.` : 'Terima kasih. Perbarui bila ada yang berubah.'}</p>
          {keterangan && <p>{keterangan}</p>}
        </div>
        {berikut && (
          <button type="button" className="btn-p" onClick={() => onBuka(berikut)}>
            {data.bagian_lengkap === 0 ? 'Mulai mengisi' : 'Lanjutkan mengisi'}
            <IconArrowRight size={16} aria-hidden="true" />
          </button>
        )}
        <span className="dasg" aria-hidden="true">
          {BAGIAN_KODE.map((k) => <i key={k} className={`s-${statusTampil(data.status, data.data, k)}`} />)}
        </span>
      </section>

      <div className="dagr">
        <ol className="dals">
          {BAGIAN_KODE.map((kode, i) => {
            const isi = data.data[kode];
            const keadaan = statusTampil(data.status, data.data, kode);
            const buka = terbuka === kode;
            // `versi` = waktu bagian ini terakhir disimpan; server lama tidak mengirimnya.
            const disimpan = keadaan === 'ok' ? formatTanggalSimpan(data.versi?.[kode], zona) : null;
            return (
              <li key={kode} className={`dax${buka ? ' buka' : ''}`}>
                <button type="button" className="dax-h" aria-expanded={buka} aria-controls={buka ? `dax-${kode}` : undefined} onClick={() => setDipilih(buka ? null : kode)}>
                  <span className={`dax-n s-${keadaan}`} aria-hidden="true">{keadaan === 'ok' ? <IconCheck size={16} stroke={3} /> : i + 1}</span>
                  <span className="dax-t2">
                    <b>{BAGIAN[kode].judul}</b>
                    <small>{keadaan === 'ok' ? ringkasBagian(kode, isi) : BAGIAN[kode].tanya}</small>
                    {draf[kode] && keadaan !== 'ok' && <small className="draf">Ada isian yang belum disimpan</small>}
                  </span>
                  <TagStatus keadaan={keadaan} />
                  <span className="dax-c" aria-hidden="true"><IconChevronDown size={18} /></span>
                </button>
                {buka && (
                  <div className="dax-b" id={`dax-${kode}`}>
                    {keadaan !== 'ok' && (
                      <p className="dax-k">{keadaan === 'usang' ? 'Perlu diperbarui: ada pertanyaan baru atau jawaban yang belum sesuai.' : BAGIAN[kode].bantuan}</p>
                    )}
                    {isi && (
                      <dl className="dadl">
                        {jawabanBagian(kode, isi).map((j) => (
                          <div key={j.label} className={j.kurang ? 'kurang' : undefined}><dt>{j.label}</dt><dd>{j.nilai}</dd></div>
                        ))}
                      </dl>
                    )}
                    <div className="dax-f">
                      {keadaan === 'usang' && <span className="dax-t">Belum lengkap</span>}
                      {disimpan && <span className="dax-t">{`Disimpan ${disimpan}`}</span>}
                      <button type="button" className={`dabt ${keadaan === 'ok' ? 'lunak' : 'utama'}`} onClick={() => onBuka(kode)}>
                        {keadaan === 'ok' && <IconPencil size={16} aria-hidden="true" />}
                        {keadaan === 'ok' ? 'Ubah jawaban' : keadaan === 'usang' ? 'Lengkapi' : 'Isi sekarang'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="dainfo">
          {/* Ekskul tidak diisi wali: diambil dari data sekolah. */}
          <div className="dain">
            <span className="daik c" aria-hidden="true"><IconUsersGroup size={20} /></span>
            <div>
              <b>Ekstrakurikuler (dari sekolah)</b>
              <p>{daftarEkskul?.length ? daftarEkskul.join(', ') : 'Belum terdaftar'}. Diisi oleh sekolah.</p>
            </div>
          </div>
          <div className="dain">
            <span className="daik" aria-hidden="true"><IconShieldLock size={20} /></span>
            <div>
              <b>Privasi data</b>
              <p>Isian hanya dilihat Guru BK untuk mendampingi anak. Tidak dibagikan ke pihak lain.</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

RingkasanAnak.propTypes = {
  anak: PropTypes.shape({ nis: PropTypes.string }).isRequired,
  data: PropTypes.shape({
    data: PropTypes.object.isRequired,
    status: PropTypes.object.isRequired,
    bagian_lengkap: PropTypes.number,
    total_bagian: PropTypes.number,
    diperbarui_pada: PropTypes.string,
    versi: PropTypes.object,
    ekskul: PropTypes.shape({ daftar: PropTypes.array }),
  }).isRequired,
  draf: PropTypes.object,
  onBuka: PropTypes.func.isRequired,
};

export default RingkasanAnak;
