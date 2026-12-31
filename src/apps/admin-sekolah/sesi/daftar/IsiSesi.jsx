// Hari berisi sesi: kartu hitungan, spanduk pengganti, lalu kartu daftar (saringan, tabel atau blok kosong, catatan kaki).
import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { IconCircleCheck, IconFilter } from '@tabler/icons-react';
import { adalahHariIni, hitungStatus, ringkasPengganti, saringLingkup, saringSesi } from '../aturan.js';
import { bentukMeta, bentukSesi } from '../bentuk.js';
import KartuHitungan from './KartuHitungan.jsx';
import SpandukPengganti from './SpandukPengganti.jsx';
import BilahSaringan from './BilahSaringan.jsx';
import TabelSesi from './TabelSesi.jsx';
import BlokKosong from './BlokKosong.jsx';
import { PILIHAN_AWAL, jenisKosong, saringanDari, teksKosong } from './aturanDaftar.js';

// Saringan yang sudah menampilkan sesi penunggu pengganti: spanduknya disembunyikan.
const TANPA_SPANDUK = new Set(['guru_nonaktif', 'guru_berhalangan', 'menunggu_pengganti']);

const IsiSesi = ({ daftar, meta, tanggal, pilihan, onPilihan, terbuka, onBukaKelompok, onBuka }) => {
  const saringan = saringanDari(pilihan);
  const lingkup = useMemo(
    () => saringLingkup(daftar, { kelasId: saringan.kelasId, guruId: saringan.guruId, mapelId: saringan.mapelId }),
    [daftar, saringan.kelasId, saringan.guruId, saringan.mapelId],
  );
  const baris = saringSesi(lingkup, saringan);
  const pilih = (kunci, nilai) => onPilihan({ ...pilihan, [kunci]: nilai });
  const pilihStatus = (status) => pilih('status', status);
  const aturUlang = () => onPilihan(PILIHAN_AWAL);

  const kosong = jenisKosong(lingkup, pilihan.status, baris.length);
  const teks = kosong && teksKosong(kosong, { lingkup, tanggal });

  return (
    <>
      <KartuHitungan hitung={hitungStatus(lingkup)} status={pilihan.status} hariIni={adalahHariIni(meta)} onStatus={pilihStatus} />
      {!TANPA_SPANDUK.has(pilihan.status) && (
        <SpandukPengganti
          ringkas={ringkasPengganti(lingkup, lingkup.length === daftar.length ? meta.menungguPengganti : null)}
          onLihat={() => pilihStatus('menunggu_pengganti')}
        />
      )}
      <section className="sx-card" aria-label="Daftar sesi">
        <BilahSaringan
          daftar={daftar}
          pilihan={pilihan}
          jumlah={baris.length}
          total={lingkup.length}
          onPilih={pilih}
          onAturUlang={aturUlang}
        />
        {kosong ? (
          <BlokKosong
            ringkas
            ikon={kosong === 'takCocok' ? IconFilter : IconCircleCheck}
            judul={teks.judul}
            teks={teks.teks}
            aksi={(
              <button type="button" className="sx-btn" onClick={kosong === 'takCocok' ? aturUlang : () => pilihStatus('semua')}>
                {teks.aksi}
              </button>
            )}
          />
        ) : (
          <TabelSesi
            daftar={baris}
            meta={meta}
            status={pilihan.status}
            terbuka={terbuka}
            onBukaKelompok={onBukaKelompok}
            onBuka={onBuka}
          />
        )}
        {pilihan.status === 'butuh' && baris.length > 0 && baris.length < lingkup.length && (
          <div className="sx-ft">
            <span>Sesi yang sudah diisi dan belum mulai disembunyikan.</span>
            <button type="button" className="sx-lk" onClick={() => pilihStatus('semua')}>{`Lihat semua sesi (${lingkup.length})`}</button>
          </div>
        )}
      </section>
    </>
  );
};

IsiSesi.propTypes = {
  daftar: PropTypes.arrayOf(bentukSesi).isRequired,
  meta: bentukMeta.isRequired,
  tanggal: PropTypes.string.isRequired,
  pilihan: PropTypes.shape({ status: PropTypes.string.isRequired }).isRequired,
  onPilihan: PropTypes.func.isRequired,
  terbuka: PropTypes.instanceOf(Set).isRequired,
  onBukaKelompok: PropTypes.func.isRequired,
  onBuka: PropTypes.func.isRequired,
};

export default IsiSesi;
