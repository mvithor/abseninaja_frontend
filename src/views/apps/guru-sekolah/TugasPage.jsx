// Daftar tugas guru pada semester aktif, satu kartu per tugas. Permintaan: list-jadwal (pilihan kelas) dan semua halaman
// daftar (50 baris per halaman, berurutan). Kelompok, cari, saringan, dan halaman dihitung di peramban; tidak ada
// permintaan per kartu. Saringan disimpan di alamat halaman.
import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { IconFileText, IconPlus, IconSearch } from '@tabler/icons-react';
import HalamanPenilaian, { Memuat } from 'src/apps/guru-sekolah/penilaian-bersama/HalamanPenilaian';
import { GalatKp } from 'src/apps/kepala-sekolah/desain/Kartu';
import Dropdown from 'src/apps/admin-sekolah/dasbor/umum/Dropdown';
import { buatApiPenilaian } from 'src/apps/guru-sekolah/penilaian-bersama/apiPenilaian';
import { aksesHilang, ulangiMuat, uraiGalatNilai } from 'src/apps/guru-sekolah/penilaian-bersama/galatPenilaian';
import { kelasDariJadwal } from 'src/apps/guru-sekolah/tugas/aturanTugas';
import {
  barisUtama, gabungTugas, KELOMPOK, kelompokDari, urutkanTugas,
} from 'src/apps/guru-sekolah/tugas/kelompokTugas';
import useSemuaTugas from 'src/apps/guru-sekolah/tugas/useSemuaTugas';
import { buangBasi } from 'src/apps/guru-sekolah/penilaian-bersama/segarBaca';
import DaftarTugas from 'src/apps/guru-sekolah/tugas/DaftarTugas';
import KepalaTugas from 'src/apps/guru-sekolah/tugas/KepalaTugas';
import 'src/apps/guru-sekolah/tugas/tugas.css';
import { hariIniDiZona } from 'src/apps/agenda-akademik/aturanAgenda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import axiosInstance from 'src/utils/axiosInstance';
import {
  RUTE_TUGAS, RUTE_TUGAS_FORM, RUTE_TUGAS_NILAI, RUTE_TUGAS_RINCIAN,
} from 'src/theme/admin/rute';

const PER_HALAMAN = 20;
const STATUS_ARSIP = [['', 'Semua'], ['DRAFT', 'Draf'], ['ARCHIVED', 'Diarsipkan']];

const Kosongan = ({ judul, teks, children = null }) => (
  <section className="kt tg-kosong">
    <span aria-hidden="true"><IconFileText size={26} stroke={1.8} /></span>
    <b>{judul}</b>
    <p>{teks}</p>
    {children}
  </section>
);

const TugasPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const zona = useSchoolTimezone();
  const hariIni = hariIniDiZona(zona);
  const navigate = useNavigate();
  const { state: kiriman } = useLocation();
  const [alamat, setAlamat] = useSearchParams();
  const api = useMemo(() => buatApiPenilaian(axiosInstance), []);

  const offering = alamat.get('offering') ?? '';
  const status = STATUS_ARSIP.some(([k]) => k === alamat.get('status')) ? alamat.get('status') : '';
  const diminta = alamat.get('k');
  const kelompok = KELOMPOK.some(([k]) => k === diminta) ? diminta : status ? 'draf' : 'perlu';
  const [cari, setCari] = useState(() => (alamat.get('q') ?? '').slice(0, 100));
  const halaman = Math.max(1, Math.trunc(Number(alamat.get('hal'))) || 1);

  const ubahSaringan = (perubahan) => {
    const baru = new URLSearchParams(alamat);
    Object.entries({ hal: '', ...perubahan }).forEach(([k, v]) => (v ? baru.set(k, v) : baru.delete(k)));
    setAlamat(baru, { replace: true });
  };

  const jadwal = useQuery({ queryKey: ['guru-tugas-jadwal', userId], queryFn: () => api.listJadwal(), retry: ulangiMuat });
  // Sesudah menilai dari Nilai atau Penilaian, hitungan lama tidak sempat tampil.
  const klien = useQueryClient();
  useState(() => buangBasi(klien, ['guru-tugas', userId, 'semua'], () => 'tugas'));
  const tugas = useSemuaTugas(api, userId);
  const kelasList = useMemo(() => kelasDariJadwal(jadwal.data?.data?.groups), [jadwal.data]);
  const terkunci = Boolean(jadwal.data?.meta?.semester_aktif?.is_locked);

  const rows = aksesHilang(tugas.error) ? null : tugas.data;
  // Saringan kelas berlaku sebelum digabung: kartu, hitungan, kelompok, dan tujuan tombol milik kelas itu saja.
  const grup = useMemo(() => {
    if (!rows) return null;
    const dipakai = offering ? rows.filter((t) => t.offering_id === offering) : rows;
    return gabungTugas(dipakai).map((g) => ({ ...g, kelompok: kelompokDari(g, hariIni, zona) }));
  }, [rows, offering, hariIni, zona]);

  const kata = cari.trim().toLowerCase();
  const cocok = urutkanTugas((grup ?? []).filter((g) => g.kelompok === kelompok
    && (kelompok !== 'draf' || !status || g.status === status)
    && (!kata || g.judul.toLowerCase().includes(kata))));
  const jumlahHalaman = Math.max(1, Math.ceil(cocok.length / PER_HALAMAN));
  const hal = Math.min(halaman, jumlahHalaman);

  const asal = { state: { dari: `${RUTE_TUGAS}?${alamat}` } };
  const rincian = (g) => navigate(`${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(barisUtama(g).id)}`, asal);
  // Tugas di kertas dinilai lewat daftar di rincian; yang berkas atau tautan dinilai satu per satu.
  const nilai = (g) => (g.mode === 'TEXT'
    ? navigate(`${RUTE_TUGAS_RINCIAN}?id=${encodeURIComponent(barisUtama(g).id)}`, { state: { ...asal.state, fokusNilai: true } })
    : navigate(`${RUTE_TUGAS_NILAI}?tugas=${encodeURIComponent(barisUtama(g).id)}`, asal));
  // Draf beberapa kelas: tiap kelas diubah sendiri, dipilih di rincian.
  const lanjut = (g) => (g.baris.length === 1 ? navigate(`${RUTE_TUGAS_FORM}?id=${encodeURIComponent(g.id)}`) : rincian(g));

  const tombolBaru = !terkunci && (
    <button type="button" className="btn-p" onClick={() => navigate(RUTE_TUGAS_FORM)}>
      <IconPlus size={18} stroke={1.8} aria-hidden="true" />
      Buat tugas
    </button>
  );

  let isi;
  if (!grup) {
    isi = tugas.isError
      ? <GalatKp judul="Daftar tugas belum bisa dimuat" pesan={uraiGalatNilai(tugas.error).pesan} onUlang={() => tugas.refetch()} />
      : <Memuat tinggi={[44, 280]} />;
  } else if (rows.length === 0) {
    isi = <Kosongan judul="Belum ada tugas" teks="Tugas akan tampil di sini.">{tombolBaru}</Kosongan>;
  } else {
    const disaring = Boolean(kata || offering || (kelompok === 'draf' && status));
    isi = (
      <>
        <div className="tg-saring">
          <div className="kx-seg tg-segb" role="group" aria-label="Kelompok tugas">
            {KELOMPOK.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={kelompok === k} onClick={() => ubahSaringan({ k, status: '' })}>
                {label}
                <em>{grup.filter((g) => g.kelompok === k).length}</em>
              </button>
            ))}
          </div>
          <label className="kq">
            <IconSearch size={16} stroke={2} aria-hidden="true" />
            <input
              className="inp" type="search" maxLength={100} placeholder="Cari judul tugas" aria-label="Cari judul tugas" value={cari}
              onChange={(e) => { setCari(e.target.value); ubahSaringan({ q: e.target.value }); }}
            />
          </label>
          <div className="tg-dd">
            <Dropdown
              abaikanPilihUlang
              id="tg-saring-kelas" label="Kelas" cari teksCari="Cari kelas"
              teks={kelasList.filter((k) => k.offeringId === offering).map((k) => `${k.mapel} ${k.kelas}`)[0] ?? 'Semua kelas'}
              opsi={[{ nilai: '', teks: 'Semua kelas', dipilih: !offering }, ...kelasList.map((k) => ({ nilai: k.offeringId, teks: `${k.mapel} ${k.kelas}`, dipilih: k.offeringId === offering }))]}
              onPilih={(v) => ubahSaringan({ offering: v })}
            />
          </div>
        </div>
        {kelompok === 'draf' && (
          <div className="kx-seg tg-status" role="group" aria-label="Status">
            {STATUS_ARSIP.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={status === k} onClick={() => ubahSaringan({ k: 'draf', status: k })}>{label}</button>
            ))}
          </div>
        )}
        {tugas.isError && <div className="kx-er" role="alert">{`Daftar belum bisa dimuat ulang. ${uraiGalatNilai(tugas.error).pesan}`}</div>}
        {cocok.length === 0 ? (
          <Kosongan
            judul={disaring ? 'Tidak ada tugas yang cocok' : kelompok === 'perlu' ? 'Semua sudah dinilai' : 'Belum ada tugas di kelompok ini'}
            teks={disaring ? 'Ubah saringan atau kata pencarian.' : 'Pilih kelompok lain di atas.'}
          />
        ) : (
          <DaftarTugas
            grup={cocok.slice((hal - 1) * PER_HALAMAN, hal * PER_HALAMAN)} hariIni={hariIni} zona={zona} terkunci={terkunci}
            onRincian={rincian} onNilai={nilai} onLanjut={lanjut}
          />
        )}
        {cocok.length > PER_HALAMAN && (
          <nav className="tg-halaman" aria-label="Halaman daftar">
            <button type="button" className="btn-s" disabled={hal <= 1} onClick={() => ubahSaringan({ hal: hal === 2 ? '' : String(hal - 1) })}>Sebelumnya</button>
            <span>{`Halaman ${hal} dari ${jumlahHalaman}`}</span>
            <button type="button" className="btn-s" disabled={hal >= jumlahHalaman} onClick={() => ubahSaringan({ hal: String(hal + 1) })}>Berikutnya</button>
          </nav>
        )}
      </>
    );
  }

  return (
    <HalamanPenilaian judul="Tugas" keterangan="Tugas untuk murid pada semester aktif">
      <div className="tgx">
        <KepalaTugas judul="Tugas" sub="Tugas untuk murid pada semester aktif" aksi={tombolBaru || null} />
        {kiriman?.pesan && <div className="gp-note strong" role="status"><p>{kiriman.pesan}</p></div>}
        {terkunci && <div className="gp-note mute" role="status"><p>Semester sudah dikunci: tugas hanya dapat dilihat.</p></div>}
        {isi}
      </div>
    </HalamanPenilaian>
  );
};

export default TugasPage;
