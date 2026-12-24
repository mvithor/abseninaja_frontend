// Tab "Penilaian langsung". Praktik dan tes: satu baris per sesi (bertambah lewat "Muat lebih banyak"). PTS dan PAS:
// satu baris per kelas dan mapel, termasuk yang belum punya sesi. Satu permintaan per halaman daftar.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useInfiniteQuery } from '@tanstack/react-query';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import { RUTE_PENILAIAN_ISI } from 'src/theme/admin/rute';
import { rekamSesi } from 'src/utils/cacheSesi';
import TagGuru from '../desain/TagGuru';
import IkonGuru from '../desain/IkonGuru';
import { Kosong, Memuat } from '../penilaian-bersama/HalamanPenilaian';
import { aksesHilang, uraiGalatNilai, ulangiMuat } from '../penilaian-bersama/galatPenilaian';
import {
  BATAS_DAFTAR, bisaHapus, jenisDiminta, LABEL_JENIS, pesanLayar, SARINGAN_JENIS, satuPerKelas, STATUS_SESI, tanggalTampil,
  teksKemajuan,
} from './aturanSesi';
import useTunda from './useTunda';

const DaftarSesi = ({ api, userId, zona, saringan, onSaringan, terkunci = false, onBuat, onUbah, onHapus }) => {
  const navigate = useNavigate();
  const [cari, setCari] = useState('');
  const perKelas = satuPerKelas(saringan);
  const q = useTunda(perKelas ? '' : cari.trim());
  const kueri = useInfiniteQuery({
    queryKey: ['guru-penilaian-sesi', userId, saringan, q],
    queryFn: ({ pageParam }) => api.daftarPenilaian({
      // Daftar per kelas diambil sekaligus (batas server 100): seorang guru tidak mengampu lebih dari itu.
      jenis: jenisDiminta(saringan), page: pageParam, limit: perKelas ? 100 : BATAS_DAFTAR, ...(q ? { q } : {}),
    }, { sesiMasihSama: rekamSesi() }),
    initialPageParam: 1,
    getNextPageParam: (hal) => (hal?.meta && hal.meta.page * hal.meta.limit < hal.meta.total ? hal.meta.page + 1 : undefined),
    gcTime: 0,
    retry: ulangiMuat,
  });
  const galat = kueri.isError ? uraiGalatNilai(kueri.error) : null;
  const baris = (kueri.data?.pages ?? []).flatMap((h) => h?.data ?? []);
  const buka = (id) => navigate(`${RUTE_PENILAIAN_ISI}?id=${encodeURIComponent(id)}`);

  let isi;
  if (galat && (aksesHilang(kueri.error) || !kueri.data)) {
    isi = galat.jenis === 'belum_ada'
      ? <div className="gp-note mute" role="status"><p>{galat.pesan}</p></div>
      : <GalatKp judul="Daftar penilaian belum bisa dimuat" pesan={pesanLayar(galat)} onUlang={() => kueri.refetch()} />;
  } else if (!kueri.data) {
    isi = <Memuat />;
  } else if (baris.length === 0) {
    let pesan = 'Tekan Buat penilaian untuk mencatat praktik atau tes.';
    if (perKelas) pesan = 'Belum ada kelas yang diampu pada semester berjalan.';
    else if (q) pesan = 'Ubah kata pencarian.';
    isi = <Kosong judul={q ? 'Penilaian tidak ditemukan' : 'Belum ada penilaian'} pesan={pesan} />;
  } else {
    isi = (
      <section className="kt gr-card">
        <ul className="pn-baris">
          {baris.map((s) => {
            const kelas = s.kelas?.nama_kelas ?? '-';
            const mapel = s.mata_pelajaran?.nama_mapel ?? '-';
            const judul = perKelas ? `${kelas} · ${mapel}` : s.judul;
            const nama = `${s.judul ?? LABEL_JENIS[saringan]} ${kelas}`;
            return (
              <li key={s.penilaian_id ?? s.offering_id}>
                <div className="pn-info">
                  <b>{judul}</b>
                  {!perKelas && <small>{[kelas, mapel, LABEL_JENIS[s.jenis]].filter(Boolean).join(' · ')}</small>}
                  {perKelas && s.judul && <small>{s.judul}</small>}
                  {s.tanggal && <small>{tanggalTampil(s.tanggal, zona)}</small>}
                  {s.penilaian_id && <small>{teksKemajuan(s.metrics)}</small>}
                </div>
                <div className="pn-tindak">
                  {STATUS_SESI[s.status] && <TagGuru teks={STATUS_SESI[s.status]} nada={s.status === 'SEBAGIAN' ? 'ms' : null} />}
                  {s.penilaian_id && (
                    <button type="button" className="bt" aria-label={`Isi nilai ${nama}`} onClick={() => buka(s.penilaian_id)}>
                      {terkunci ? 'Lihat nilai' : 'Isi nilai'}
                    </button>
                  )}
                  {s.penilaian_id && !terkunci && (
                    <button type="button" className="bt tolak" aria-label={`Ubah ${nama}`} onClick={() => onUbah({ ...s, jenis: s.jenis ?? saringan })}>Ubah</button>
                  )}
                  {bisaHapus(s) && !terkunci && (
                    <button type="button" className="bt tolak" aria-label={`Hapus ${nama}`} onClick={() => onHapus(s)}>Hapus</button>
                  )}
                  {!s.penilaian_id && !terkunci && (
                    <button type="button" className="bt" aria-label={`Buat ${LABEL_JENIS[saringan]} ${judul}`} onClick={() => onBuat({ jenis: saringan, offeringId: s.offering_id })}>
                      Buat
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {galat && <div className="kx-er" role="alert">{`Daftar belum bisa dimuat lagi. ${pesanLayar(galat)}`}</div>}
        {kueri.hasNextPage && (
          <div className="pn-lagi">
            <button type="button" className="btn-s" disabled={kueri.isFetchingNextPage} onClick={() => kueri.fetchNextPage()}>
              {kueri.isFetchingNextPage ? 'Memuat...' : 'Muat lebih banyak'}
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <>
      <div className="gp-tool">
        <div className="kx-seg gr-fl pn-jenis" role="group" aria-label="Jenis penilaian">
          {SARINGAN_JENIS.map(([k, label]) => (
            <button key={k} type="button" aria-pressed={saringan === k} onClick={() => onSaringan(k)}>{label}</button>
          ))}
        </div>
        {!perKelas && (
          <label className="pg-q">
            <span className="vh">Cari penilaian</span>
            <IkonGuru nama="search" s={18} />
            <input type="search" placeholder="Cari judul penilaian" value={cari} autoComplete="off" maxLength={100} onChange={(e) => setCari(e.target.value)} />
          </label>
        )}
      </div>
      {isi}
    </>
  );
};

DaftarSesi.propTypes = {
  api: PropTypes.object.isRequired,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  zona: PropTypes.string,
  saringan: PropTypes.string.isRequired,
  onSaringan: PropTypes.func.isRequired,
  terkunci: PropTypes.bool,
  onBuat: PropTypes.func.isRequired,
  onUbah: PropTypes.func.isRequired,
  onHapus: PropTypes.func.isRequired,
};

export default DaftarSesi;
