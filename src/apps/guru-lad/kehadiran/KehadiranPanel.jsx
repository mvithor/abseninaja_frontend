import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, IconButton,
  Stack, Tooltip, Typography,
} from '@mui/material';
import {
  IconChecks, IconPencil, IconPlus, IconSortAscending, IconTrash,
} from '@tabler/icons-react';
import {
  simpanKehadiranBanyak, tambahPertemuan, ubahPertemuan, hapusPertemuan, urutPertemuan, hapusIsianKehadiran, pesanGalat,
} from '../api';
import { uraiTempel, terapkanTempel } from '../nilai/tempel';
import { gayaGrid } from '../nilai/gayaGrid';
import HapusDialog from '../komponen/HapusDialog';
import MenuAksiKolom from '../komponen/MenuAksiKolom';
import JudulTab from '../komponen/JudulTab';
import TandaKeluar from '../komponen/TandaKeluar';
import PetunjukTab from '../komponen/PetunjukTab';
import BilahSimpan from '../komponen/BilahSimpan';
import { useTheme } from '@mui/material/styles';
import { warnaRingkasan, gayaTombol } from '../ringkasan/gayaRingkasan';
import PertemuanFormDialog from './PertemuanFormDialog';
import HapusIsianDialog from './HapusIsianDialog';
import {
  galatHapusIsian, hasilHapusIsian, isianGuru, sasaranBerubah, sebutanIsian,
} from './hapusIsian';
import {
  KODE_HADIR, TEKS_KODE, bacaKodeSel, kunciSel, petaKehadiran, kodeEfektif, rekapSiswa,
  selUntukSemuaHadir, terapkanIsian, hitungPengosonganKode, susunMuatanSimpan, tanggalPanjang, tanggalPendek,
  idKronologis, perluUrutKronologis, kelompokLm, ditolakTerkunci, asalCatatan, petaAsal,
} from './kehadiran';
import AlertOtomatis from 'src/components/alerts/AlertOtomatis';
import { KEPASTIAN, kepastianSimpan, pesanSimpanGagal } from '../kepastian';
import { KALIMAT_KEPUTUSAN } from '../sambungan/kehadiranSambung';
import { penyimpanKunciHasilTidakPasti } from 'src/utils/hasilTidakPasti';

// Tambahan gaya khusus tab ini di atas gayaGrid, mengikuti desain: huruf di tengah sel, latar sel menurut status
// (huruf tetap tampil, jadi status tidak hanya lewat warna), kolom rekap H S I A, dan baris judul grup lingkup materi.
const gayaKehadiran = [
  gayaGrid,
  (theme) => {
    const w = warnaRingkasan(theme);
    return {
      '& table': { minWidth: 'max-content' },
      '& thead th': { textAlign: 'center' },
      '& thead th.nama, & thead th.no': { textAlign: 'left' },
      '& thead th.kolom-p': { textAlign: 'left', minWidth: 116, padding: '10px 6px 10px 14px' },
      '& thead th.grup': {
        background: w.latar, textAlign: 'left', fontSize: 14, fontWeight: 600, padding: '0 14px', borderLeft: `1px solid ${w.garis}`,
      },
      '& thead th.grup span': { fontWeight: 400, color: w.sekunder, marginLeft: 8, fontSize: 13 },
      '& .awal-lm': { borderLeft: `1px solid ${w.garis}` },
      // Lebar minimum nama hanya di layar lebar: di layar sempit `gayaGrid` menyempitkannya (140 px) supaya jendela gulir
      // ke kolom pertemuan tetap lebar dan tombol hapus isian terjangkau.
      '& .nama': { fontWeight: 600, [theme.breakpoints.up('sm')]: { minWidth: 200 } },
      '& .sel': { minWidth: 116, height: 54, [theme.breakpoints.down('sm')]: { minWidth: 136 } },
      '& .isi': { height: 54 },
      '& .sel input': { height: 52, width: 52, textAlign: 'center', fontWeight: 400, textTransform: 'uppercase' },
      '& .sel.kode-S': { background: 'rgba(83,155,255,.2)' },
      '& .sel.kode-I': { background: 'rgba(255,174,31,.24)' },
      '& .sel.kode-A': { background: 'rgba(250,137,107,.28)' },
      '& .sel.kode-A input': { fontWeight: 700 },
      // Sel yang belum disimpan: garis putus-putus di dalam sel (bukan hanya warna), tanpa menimpa latar status.
      '& td.kotor': { outline: `2px dashed ${w.sekunder}`, outlineOffset: -2, boxShadow: 'none' },
      '& td.salah': { background: theme.palette.error.light, outline: `2px solid ${theme.palette.error.main}`, outlineOffset: -2, boxShadow: 'none' },
      '& .rekap': { minWidth: 56, textAlign: 'center', color: w.ink },
      // Asal catatan ditulis, bukan hanya diwarnai.
      '& .sel .isi': { position: 'relative' },
      '& .asal': {
        position: 'absolute', right: 4, bottom: 2, fontSize: 11, lineHeight: '14px', color: w.ink, pointerEvents: 'none',
        [theme.breakpoints.down('sm')]: { bottom: 0 },
      },
      '& .asal-kolom': { display: 'block', fontSize: 12, fontWeight: 600, color: w.ink, lineHeight: 1.3 },
      // Di sebelah kanan isian (kolom paling sempit 116px), di atas tulisan asalnya.
      // Di layar sempit target ketuk 40 px; sel dilebarkan 20 px supaya tombol tidak menimpa isian.
      '& .hapus-isian': {
        position: 'absolute', right: 0, top: 0, width: 32, height: 32, color: w.ink,
        [theme.breakpoints.down('sm')]: { width: 40, height: 40 },
      },
      '& .sel input:read-only': { cursor: 'default' },
      '& .rekap.alpa': { background: 'rgba(250,137,107,.24)', fontWeight: 700 },
      '& tbody tr:hover td:not(.sel):not(.alpa)': { background: w.barisHover },
    };
  },
];

/**
 * `readOnly`: kelas contoh. `terkunci` (`kunci.kehadiran` dari server): kehadiran berasal dari Abseninaja, jadi hanya
 * dilihat; kaitan lingkup materi tetap dapat diubah dan pertemuan buatan guru dapat dihapus (28.7).
 * `kehadiranTersedia`: server menyatakan mampu menyalin kehadiran (`ping.kemampuan`). Hanya dengan itu isian guru yang
 * tersimpan pada kelas terkunci dapat dihapus per sel.
 */
export default function KehadiranPanel({
  kelasId, siswa, pertemuan, lm, kehadiran, waktuSekolah, readOnly, kelolaMurid = true, terkunci = false,
  kehadiranTersedia = true, onBerubah, onAksesBerubah = () => {},
}) {
  const bisaIsi = !readOnly && !terkunci;
  const server = useMemo(() => petaKehadiran(kehadiran), [kehadiran]);
  const asal = useMemo(() => petaAsal(kehadiran), [kehadiran]);
  const hariIni = waktuSekolah?.hari_ini;
  const zona = waktuSekolah?.zona;

  const [edit, setEdit] = useState({});
  const [galatServer, setGalatServer] = useState({});
  const [pesan, setPesan] = useState(null);
  const [sibuk, setSibuk] = useState(false);
  const [konfirmasiKosong, setKonfirmasiKosong] = useState(0);
  const [form, setForm] = useState(null); // { baru: true } | { pertemuan }
  const [hapus, setHapus] = useState(null);
  // Setiap pembukaan dialog pertemuan dan dialog Hapus memakai instans baru, sehingga isian, kiriman yang masih berjalan,
  // atau galat dialog sebelumnya tidak terbawa.
  const [formKe, setFormKe] = useState(0);
  const [hapusKe, setHapusKe] = useState(0);
  const wadah = useRef(null);
  // Hapus isian guru pada kelas tersambung: `sasaran` bertahan selama dialognya menutup.
  const bolehHapusIsian = terkunci && !readOnly && kehadiranTersedia;
  const [konfirmasiIsian, setKonfirmasiIsian] = useState({ buka: false, sasaran: null });
  const [menghapusIsian, setMenghapusIsian] = useState(false);
  const kirimanIsian = useRef(false);
  // Ke mana fokus pindah sesudah dialog hapus isian tertutup: `sel`, `pesan`, atau `null` (kembali ke pemicunya).
  const fokusSesudah = useRef(null);
  const wadahPesan = useRef(null);
  // Jawaban hapus isian yang tiba sesudah halaman dilepas atau sesi berganti tidak boleh menyentuh layar maupun cache.
  const terpasang = useRef(true);
  useEffect(() => {
    terpasang.current = true;
    return () => { terpasang.current = false; };
  }, []);

  // Kelas terkunci diurutkan menurut tanggal: salinan susulan untuk tanggal lama bernomor lebih besar (28.5) dan guru
  // tidak dapat mengurutkannya sendiri. Selain itu urutan nomor milik guru.
  const urut = useMemo(() => {
    if (!terkunci) return [...pertemuan].sort((a, b) => a.nomor - b.nomor);
    const perId = new Map(pertemuan.map((p) => [p.id, p]));
    return idKronologis(pertemuan).map((id) => perId.get(id));
  }, [pertemuan, terkunci]);
  const jumlahKotor = Object.keys(edit).length;
  const perluUrut = useMemo(() => perluUrutKronologis(pertemuan), [pertemuan]);

  // Isian untuk siswa atau pertemuan yang sudah tidak ada (dihapus) tidak boleh tertinggal sebagai "belum disimpan".
  useEffect(() => {
    const idP = new Set(pertemuan.map((p) => p.id));
    const idS = new Set(siswa.map((s) => s.id));
    setEdit((prev) => {
      const sisa = Object.entries(prev).filter(([k]) => {
        const [s, p] = k.split(':').map(Number);
        return idS.has(s) && idP.has(p);
      });
      return sisa.length === Object.keys(prev).length ? prev : Object.fromEntries(sisa);
    });
  }, [pertemuan, siswa]);

  // Kelas yang menjadi terkunci selagi dipakai (tersambung lagi, atau 409 saat menyimpan): isian yang belum disimpan
  // dibuang dan dialog yang aksinya tidak berlaku lagi ditutup, dengan keterangan. Pesan penolakan server yang sedang
  // tampil dipertahankan.
  useEffect(() => {
    if (!terkunci) return;
    const tutupTambah = Boolean(form?.baru);
    const tutupHapus = Boolean(hapus) && hapus.sumber !== 'LAD';
    if (jumlahKotor === 0 && !tutupTambah && !tutupHapus) return;
    const akibat = [];
    if (jumlahKotor > 0) {
      setEdit({});
      setGalatServer({});
      setKonfirmasiKosong(0);
      akibat.push(`${jumlahKotor} isian yang belum disimpan dibuang.`);
    }
    if (tutupTambah) {
      setForm(null);
      akibat.push('Dialog Tambah pertemuan ditutup; pertemuan tidak dapat ditambah di sini.');
    }
    if (tutupHapus) {
      setHapus(null);
      akibat.push(`Dialog Hapus pertemuan P${hapus.nomor} ditutup; pertemuan dari Abseninaja tidak dapat dihapus di sini.`);
    }
    setPesan((lama) => ({
      jenis: 'warning',
      tetap: true,
      teks: `${lama?.terkunci ? lama.teks : 'Kehadiran kelas ini sekarang mengikuti Abseninaja.'} ${akibat.join(' ')}`,
    }));
  }, [terkunci, jumlahKotor, form, hapus]);

  // Sel yang sesudah dimuat ulang tidak lagi berisi isian guru tidak ditawarkan untuk dihapus.
  useEffect(() => {
    if (!konfirmasiIsian.buka || menghapusIsian) return;
    const { sasaran } = konfirmasiIsian;
    const k = kunciSel(sasaran.siswaId, sasaran.pertemuanId);
    const sebab = sasaranBerubah(sasaran, { boleh: bolehHapusIsian, sumber: server.has(k) ? asal.get(k) : undefined });
    if (!sebab) return;
    fokusSesudah.current = 'pesan';
    setKonfirmasiIsian((lama) => ({ ...lama, buka: false }));
    setPesan({ jenis: 'warning', tetap: true, teks: sebab });
  }, [konfirmasiIsian, menghapusIsian, bolehHapusIsian, server, asal]);

  useEffect(() => {
    if (jumlahKotor === 0) return undefined;
    const tahan = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', tahan);
    return () => window.removeEventListener('beforeunload', tahan);
  }, [jumlahKotor]);

  /**
   * 409 TERKUNCI_ABSENIN: tampilkan penolakannya dan muat ulang, supaya `kunci` dan isi mengikuti server.
   * `sudahDimuat`: pemanggil sudah meminta muat ulang untuk tindakan yang sama.
   */
  const tolakTerkunci = (error, { sudahDimuat = false } = {}) => {
    if (!ditolakTerkunci(error)) return false;
    const teks = pesanGalat(error).replace(/\.$/, '');
    setPesan({
      jenis: 'warning', tetap: true, terkunci: true, teks: `${teks}.`,
    });
    if (!sudahDimuat) onBerubah();
    return true;
  };

  const bersihkanGalat = (k) => setGalatServer((prev) => {
    if (!(k in prev)) return prev;
    const lanjut = { ...prev };
    delete lanjut[k];
    return lanjut;
  });

  const fokus = (baris, kolom) => {
    const el = wadah.current?.querySelector(`input[data-r="${baris}"][data-c="${kolom}"]`);
    if (el) { el.focus(); el.select(); }
  };

  const ubahSel = (k, teks, r, c) => {
    if (!bisaIsi) return;
    setEdit((prev) => terapkanIsian(prev, k, teks, server));
    bersihkanGalat(k);
    setPesan(null); // pesan hasil aksi sebelumnya sudah basi begitu guru mengubah sel lagi
    // Satu huruf sah: kursor turun ke siswa berikutnya, supaya satu kolom bisa diisi tanpa menyentuh mouse.
    if (teks.trim().length === 1 && !bacaKodeSel(teks).galat) setTimeout(() => fokus(r + 1, c), 0);
  };

  const rapikanSel = (k, teks) => {
    if (!bisaIsi) return;
    // Kata penuh ("Sakit", "TK") dijadikan kode baku saat sel ditinggalkan.
    const b = bacaKodeSel(teks);
    if (!b.galat && b.kode !== null && teks !== b.kode) setEdit((prev) => terapkanIsian(prev, k, b.kode, server));
  };

  const tempel = (e, r, c) => {
    if (!bisaIsi) return;
    const data = uraiTempel(e.clipboardData.getData('text'));
    if (data.length === 0 || (data.length === 1 && data[0].length === 1)) return;
    e.preventDefault();
    const { perubahan, terpotong } = terapkanTempel({
      data, mulaiBaris: r, mulaiKolom: c, jumlahBaris: siswa.length, jumlahKolom: urut.length,
    });
    // Nama status Absenin ("Hadir", "TK", "alpa") dibakukan menjadi kode saat ditempel; yang tidak dikenal tetap
    // apa adanya supaya terlihat salah dan harus diperbaiki.
    const baku = (teks) => { const b = bacaKodeSel(teks); return b.galat ? teks : (b.kode ?? ''); };
    setEdit((prev) => perubahan.reduce(
      (acc, p) => terapkanIsian(acc, kunciSel(siswa[p.baris].id, urut[p.kolom].id), baku(p.teks), server),
      prev,
    ));
    setGalatServer({});
    setPesan(terpotong > 0
      ? { jenis: 'warning', teks: `${perubahan.length} sel ditempel. ${terpotong} sel di luar tabel diabaikan.` }
      : { jenis: 'info', teks: `${perubahan.length} sel ditempel. Periksa lalu klik Simpan.` });
  };

  /** Buka konfirmasi hapus untuk sel itu; `false` bila selnya bukan isian guru yang dapat dihapus. */
  const mintaHapusIsian = (r, c) => {
    const s = siswa[r];
    const p = urut[c];
    const k = kunciSel(s.id, p.id);
    if (!bolehHapusIsian || !server.has(k) || !isianGuru(asal.get(k))) return false;
    fokusSesudah.current = null;
    setPesan(null);
    setKonfirmasiIsian({
      buka: true,
      r,
      c,
      sasaran: {
        siswaId: s.id, pertemuanId: p.id, nama: s.nama, nomor: p.nomor, tanggal: p.tanggal, kode: server.get(k), asal: asal.get(k),
      },
    });
    return true;
  };

  const hapusIsian = async () => {
    if (kirimanIsian.current || !konfirmasiIsian.buka) return;
    kirimanIsian.current = true;
    const { sasaran } = konfirmasiIsian;
    const sesiAwal = penyimpanKunciHasilTidakPasti.sesi();
    const masihSah = () => terpasang.current && penyimpanKunciHasilTidakPasti.sesi() === sesiAwal;
    setMenghapusIsian(true);
    let akhir;
    try {
      akhir = hasilHapusIsian(sasaran, await hapusIsianKehadiran(kelasId, sasaran.pertemuanId, sasaran.siswaId));
    } catch (error) {
      if (masihSah() && error.response?.status === 403) onAksesBerubah();
      akhir = galatHapusIsian(sasaran, error, pesanGalat(error));
    }
    kirimanIsian.current = false;
    if (!terpasang.current) return;
    setKonfirmasiIsian((lama) => ({ ...lama, buka: false }));
    setMenghapusIsian(false);
    // Sesi berganti: jawaban akun lama tidak ditulis ke layar dan tidak memuat ulang cache sesi baru.
    if (!masihSah()) return;
    fokusSesudah.current = akhir.jenis === 'warning' ? 'pesan' : 'sel';
    setPesan(akhir);
    // Apa pun jawabannya, isi layar mengikuti yang tersimpan.
    onBerubah();
  };

  const sesudahTutupIsian = () => {
    if (fokusSesudah.current === 'sel') fokus(konfirmasiIsian.r, konfirmasiIsian.c);
    else if (fokusSesudah.current === 'pesan') wadahPesan.current?.focus();
  };

  const tombol = (e, r, c) => {
    if (bolehHapusIsian && (e.key === 'Delete' || e.key === 'Backspace')) {
      if (mintaHapusIsian(r, c)) e.preventDefault();
    } else if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); fokus(r + (e.shiftKey ? -1 : 1), c); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); fokus(r - 1, c); }
    else if (e.key === 'ArrowRight' && e.currentTarget.selectionStart === e.currentTarget.value.length) { e.preventDefault(); fokus(r, c + 1); }
    else if (e.key === 'ArrowLeft' && e.currentTarget.selectionStart === 0) { e.preventDefault(); fokus(r, c - 1); }
  };

  const semuaHadir = (pertemuanId) => {
    const kunci = selUntukSemuaHadir(pertemuanId, siswa, edit, server);
    if (kunci.length === 0) {
      setPesan({ jenis: 'info', teks: 'Semua murid pada pertemuan ini sudah punya catatan; tidak ada yang diubah.' });
      return;
    }
    setEdit((prev) => kunci.reduce((acc, k) => terapkanIsian(acc, k, 'H', server), prev));
    setPesan({ jenis: 'info', teks: `${kunci.length} sel kosong diisi H. Ubah yang tidak hadir, lalu klik Simpan.` });
  };

  const w = warnaRingkasan(useTheme());
  const grup = useMemo(() => kelompokLm(urut, lm), [urut, lm]);
  const awalGrup = useMemo(() => new Set(grup.map((g) => g.awal)), [grup]);
  const adaGalatLokal = Object.values(edit).some((t) => bacaKodeSel(t).galat);

  const mintaSimpan = () => {
    const kosong = hitungPengosonganKode(edit, server);
    if (kosong > 0) setKonfirmasiKosong(kosong); else simpan();
  };

  const simpan = async () => {
    setKonfirmasiKosong(0);
    const muatan = susunMuatanSimpan(edit);
    setSibuk(true);
    setPesan(null);
    setGalatServer({});
    try {
      const { ringkasan } = await simpanKehadiranBanyak(kelasId, muatan);
      setEdit({});
      setPesan({
        jenis: 'success',
        teks: `Tersimpan: ${ringkasan.disimpan} diubah, ${ringkasan.dihapus} dikosongkan, ${ringkasan.tidak_berubah} tidak berubah.`,
      });
      onBerubah();
    } catch (error) {
      const sudah = new Set((error.berhasil ?? []).map((x) => kunciSel(x.siswa_id, x.pertemuan_id)));
      if (sudah.size > 0) {
        setEdit((prev) => Object.fromEntries(Object.entries(prev).filter(([k]) => !sudah.has(k))));
        onBerubah();
      }
      if (tolakTerkunci(error, { sudahDimuat: sudah.size > 0 })) return;
      const peta = {};
      (error.response?.data?.galat ?? []).forEach((g) => {
        const c = typeof g.indeks === 'number' ? error.catatanGagal?.[g.indeks] : null;
        if (c) peta[kunciSel(c.siswa_id, error.pertemuanGagal)] = g.pesan;
      });
      setGalatServer(peta);
      setPesan(pesanSimpanGagal(error, { teksPasti: pesanGalat(error, 'Kehadiran belum tersimpan. Coba lagi.'), objek: 'kehadiran' }));
      // Belum pasti tersimpan: muat ulang dari server supaya tampilan mengikuti yang sebenarnya tersimpan.
      if (sudah.size === 0 && kepastianSimpan(error) === KEPASTIAN.TIDAK_PASTI) onBerubah();
    } finally {
      setSibuk(false);
    }
  };

  const buang = () => { setEdit({}); setGalatServer({}); setPesan(null); };

  const urutkan = async () => {
    setSibuk(true);
    setPesan(null);
    try {
      await urutPertemuan(kelasId, idKronologis(pertemuan));
      onBerubah();
      setPesan({ jenis: 'success', teks: 'Pertemuan diurutkan menurut tanggal.' });
    } catch (error) {
      if (!tolakTerkunci(error)) setPesan({ jenis: 'error', teks: pesanGalat(error, 'Urutan belum tersimpan. Coba lagi.') });
    } finally {
      setSibuk(false);
    }
  };

  // Galat dialog tetap diteruskan ke dialognya.
  const muatUlangBilaTerkunci = (error) => { tolakTerkunci(error); throw error; };

  const simpanForm = async (n) => {
    if (form.pertemuan) await ubahPertemuan(kelasId, form.pertemuan.id, n).catch(muatUlangBilaTerkunci);
    else await tambahPertemuan(kelasId, n).catch(muatUlangBilaTerkunci);
    onBerubah();
  };
  // Pertemuan yang diubah pada kelas terkunci hanya menerima kaitan lingkup materi.
  const hanyaLm = terkunci && Boolean(form?.pertemuan);

  const dialogForm = !readOnly && (
    <PertemuanFormDialog
      key={`form-${formKe}`}
      buka={Boolean(form)}
      judul={form?.pertemuan
        ? `Ubah ${hanyaLm ? 'lingkup materi' : 'pertemuan'} P${form.pertemuan.nomor}`
        : 'Tambah pertemuan'}
      awal={form?.pertemuan ? { tanggal: form.pertemuan.tanggal, lingkup_materi_id: form.pertemuan.lingkup_materi_id } : undefined}
      hariIni={hariIni}
      zona={zona}
      pertemuan={pertemuan}
      kecualiId={form?.pertemuan?.id}
      lm={lm}
      hanyaLm={hanyaLm}
      onSimpan={simpanForm}
      onTutup={() => setForm((kini) => (kini === form ? null : kini))}
    />
  );
  const dialogHapus = !readOnly && (
    <HapusDialog
      key={`hapus-${hapusKe}`}
      buka={Boolean(hapus)}
      judul="Hapus pertemuan"
      uraian={hapus ? `Hapus pertemuan P${hapus.nomor} (${tanggalPanjang(hapus.tanggal)})? Nomor pertemuan sesudahnya bergeser satu.` : ''}
      onTutup={() => setHapus((kini) => (kini === hapus ? null : kini))}
      onHapus={async (konfirmasi) => {
        await hapusPertemuan(kelasId, hapus.id, konfirmasi).catch(muatUlangBilaTerkunci);
        onBerubah();
      }}
    />
  );

  const bukaForm = (isi) => { setFormKe((n) => n + 1); setForm(isi); };
  const bukaHapus = (p) => { setHapusKe((n) => n + 1); setHapus(p); };

  // Hapus hanya untuk pertemuan buatan guru bila kelasnya terkunci; server menolak yang berasal dari Abseninaja.
  const aksiKolom = (p) => [
    bisaIsi && { kunci: 'semua-hadir', teks: 'Semua hadir', ikon: <IconChecks size={20} />, onPilih: () => semuaHadir(p.id) },
    {
      kunci: 'ubah', teks: terkunci ? 'Ubah lingkup materi' : 'Ubah pertemuan', ikon: <IconPencil size={20} />, onPilih: () => bukaForm({ pertemuan: p }),
    },
    (!terkunci || p.sumber === 'LAD') && {
      kunci: 'hapus', teks: 'Hapus pertemuan', ikon: <IconTrash size={20} />, onPilih: () => bukaHapus(p), bahaya: true,
    },
  ].filter(Boolean);

  const adaIsianGuru = bolehHapusIsian && kehadiran.some((h) => isianGuru(h.sumber));
  const pengecualian = adaIsianGuru ? '; isian manual atau impor yang tersimpan dapat dihapus per sel' : '';
  const keterangan = terkunci
    ? `Kehadiran kelas ini berasal dari Abseninaja dan hanya dapat dilihat di sini${pengecualian}. Rekap dihitung dari ${pertemuan.length} pertemuan yang tercatat.`
    : `Rekap dihitung dari ${pertemuan.length} pertemuan yang dicatat. Perubahan baru tersimpan setelah tombol Simpan kehadiran ditekan.`;
  const belumTersedia = terkunci && !kehadiranTersedia && (
    <Alert severity="info" sx={{ alignSelf: 'stretch' }}>
      Kehadiran dari Abseninaja belum tersedia di server ini. Absensi tetap dicatat di Abseninaja; tab ini hanya dapat dilihat.
    </Alert>
  );
  const pesanPanel = pesan && (
    <Box ref={wadahPesan} tabIndex={-1} sx={{ alignSelf: 'stretch' }}>
      <AlertOtomatis severity={pesan.jenis} pemicu={pesan} durasi={pesan.tetap ? 0 : undefined} tombolTutup onTutup={() => setPesan(null)}>
        {pesan.teks}
      </AlertOtomatis>
    </Box>
  );
  const aksiHeader = bisaIsi && (
    <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap">
      <Button variant="outlined" startIcon={<IconPlus size={20} />} onClick={() => bukaForm({ baru: true })} sx={gayaTombol(w, { garis: true })}>
        Tambah pertemuan
      </Button>
      <Button
        variant="outlined"
        startIcon={<IconSortAscending size={20} />}
        onClick={urutkan}
        disabled={sibuk || !perluUrut}
        title={perluUrut ? undefined : 'Pertemuan sudah berurutan menurut tanggal'}
        sx={gayaTombol(w, { garis: true })}
      >
        Urutkan menurut tanggal
      </Button>
    </Stack>
  );
  const peringatanZona = waktuSekolah?.zona_bawaan && (
    <Alert severity="warning">
      Zona waktu sekolah belum diisi dengan benar di data sekolah, jadi dipakai WIB. Bila sekolah di WITA atau WIT,
      tanggal &quot;hari ini&quot; bisa meleset satu hari; minta admin sekolah memperbaikinya.
    </Alert>
  );

  if (siswa.length === 0 || pertemuan.length === 0) {
    let subjudul = kelolaMurid
      ? 'Isi daftar murid dan pertemuan dulu untuk mencatat kehadiran.'
      : 'Kehadiran dapat dicatat setelah daftar murid dan pertemuan tersedia.';
    if (terkunci) subjudul = 'Kehadiran kelas ini berasal dari Abseninaja dan hanya dapat dilihat di sini.';
    let kosong = readOnly
      ? 'Kelas ini belum memiliki pertemuan.'
      : 'Belum ada pertemuan. Tambahkan pertemuan pada tanggal berlangsungnya, lalu catat kehadiran murid.';
    if (terkunci) kosong = 'Belum ada kehadiran yang tersalin dari absensi mapel di Abseninaja.';
    return (
      <Stack spacing={2.5} alignItems="flex-start">
        <JudulTab judul="Kehadiran murid" keterangan={subjudul} />
        {peringatanZona}
        {belumTersedia}
        {pesan?.tetap && pesanPanel}
        <Alert severity="info" sx={{ alignSelf: 'stretch' }}>
          {siswa.length === 0 ? (kelolaMurid ? 'Isi daftar murid dulu di tab Murid. ' : 'Daftar murid diisi admin sekolah di Abseninaja. ') : ''}
          {pertemuan.length === 0 ? kosong : ''}
        </Alert>
        {bisaIsi && (
          <Button variant="contained" startIcon={<IconPlus size={20} />} onClick={() => bukaForm({ baru: true })}>
            Tambah pertemuan
          </Button>
        )}
        {dialogForm}
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <JudulTab judul="Kehadiran murid" keterangan={keterangan} aksi={aksiHeader || undefined} />
      {peringatanZona}
      {belumTersedia}
      <PetunjukTab
        butir={terkunci ? [
          <>Huruf <b>H</b> berarti hadir, <b>S</b> sakit, <b>I</b> izin, dan <b>A</b> alpa. Perbaikan dilakukan pada absensi mapel di Abseninaja.</>,
          <>Sel <b>kosong berarti belum dicatat</b>, bukan alpa, dan tidak dihitung.</>,
          <>Tulisan <b>manual</b> atau <b>impor</b> pada sel menandai catatan yang tidak berasal dari Abseninaja. <b>Buatan guru</b> menandai pertemuan yang dibuat di sini.</>,
          bolehHapusIsian ? KALIMAT_KEPUTUSAN.isianManualDapatDihapus : KALIMAT_KEPUTUSAN.isianManualTersambung,
          'Menu titik tiga di kepala kolom berisi Ubah lingkup materi; pertemuan buatan guru juga dapat dihapus.',
        ] : [
          <>Ketik <b>H</b> (hadir), <b>S</b> (sakit), <b>I</b> (izin), atau <b>A</b> (alpa, tanpa keterangan); kursor turun sendiri.</>,
          <>Sel <b>kosong berarti belum dicatat</b>, bukan alpa, dan tidak dihitung.</>,
          'Menu titik tiga di kepala kolom berisi Semua hadir (hanya mengisi sel yang kosong), Ubah, dan Hapus pertemuan.',
          'Kolom H S I A di kiri menghitung dari isian yang tampil.',
        ]}
      />
      {pesanPanel}
      {adaGalatLokal && !pesan && (
        <Alert severity="warning">Ada sel dengan isian tidak sah (ditandai !). Perbaiki dulu sebelum menyimpan.</Alert>
      )}

      <Box ref={wadah} sx={gayaKehadiran} role="region" aria-label="Tabel kehadiran murid" tabIndex={-1}>
        <table>
          <thead>
            <tr>
              <th className="no" rowSpan={2} scope="col">No</th>
              <th className="nama" rowSpan={2} scope="col">Nama murid</th>
              {KODE_HADIR.map((kode) => (
                <th key={kode} className="rekap" rowSpan={2} scope="col" title={TEKS_KODE[kode]}>{kode}</th>
              ))}
              {grup.map((g) => (
                <th key={g.awal} className="grup" colSpan={g.jumlah} scope="colgroup">
                  {g.label}<span>{g.jumlah} pertemuan</span>
                </th>
              ))}
            </tr>
            <tr>
              {urut.map((p, c) => (
                <th key={p.id} scope="col" className={`kolom-p${awalGrup.has(c) && c > 0 ? ' awal-lm' : ''}`}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
                    <Box>
                      <Box component="span" sx={{ display: 'block', fontWeight: 600, fontSize: 15, lineHeight: 1.25 }} title={`Pertemuan ke-${p.nomor}, ${tanggalPanjang(p.tanggal)}`}>{`P${p.nomor}`}</Box>
                      <Box component="span" sx={{ display: 'block', fontSize: 13, fontWeight: 400, color: w.sekunder, lineHeight: 1.3 }}>{tanggalPendek(p.tanggal)}</Box>
                      {terkunci && p.sumber === 'LAD' && <span className="asal-kolom">buatan guru</span>}
                    </Box>
                    {!readOnly && (
                      <MenuAksiKolom
                        label={terkunci
                          ? `Aksi pertemuan ${p.nomor}: ubah lingkup materi${p.sumber === 'LAD' ? ', hapus' : ''}`
                          : `Aksi pertemuan ${p.nomor}: semua hadir, ubah, hapus`}
                        judul={`Aksi pertemuan ${p.nomor}`}
                        item={aksiKolom(p)}
                      />
                    )}
                  </Stack>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {siswa.map((s, r) => {
              const rs = rekapSiswa(s.id, urut, edit, server);
              return (
                <tr key={s.id}>
                  <td className="no">{s.urutan}</td>
                  <td className="nama" title={s.nama}>{s.nama}<TandaKeluar tanggal={s.keluar_pada} /></td>
                  {KODE_HADIR.map((kode) => (
                    <td key={kode} className={`rekap${kode === 'A' && rs.A > 0 ? ' alpa' : ''}`} aria-label={`${TEKS_KODE[kode]}: ${rs[kode]} dari ${rs.tercatat} tercatat`}>
                      {rs[kode]}
                    </td>
                  ))}
                  {urut.map((p, c) => {
                    const k = kunciSel(s.id, p.id);
                    const diEdit = k in edit;
                    const teks = diEdit ? edit[k] : (server.get(k) ?? '');
                    const { kode, galat: galatLokal } = kodeEfektif(k, edit, server);
                    const galat = galatLokal || galatServer[k];
                    let kelasSel = 'sel';
                    if (galat) kelasSel += ' salah'; else if (diEdit) kelasSel += ' kotor';
                    if (!galat && kode) kelasSel += ` kode-${kode}`;
                    if (awalGrup.has(c) && c > 0) kelasSel += ' awal-lm';
                    let judulSel = kode ? TEKS_KODE[kode] : 'Belum dicatat';
                    if (galat) judulSel = galat; else if (diEdit) judulSel = `${judulSel} (belum disimpan)`;
                    // Asal catatan hanya relevan pada kelas dari Abseninaja yang tersambung.
                    const catatanAsal = terkunci && kode ? asalCatatan(asal.get(k)) : null;
                    if (catatanAsal) judulSel = `${judulSel}, ${catatanAsal.teks}`;
                    return (
                      <td key={p.id} className={kelasSel} title={judulSel}>
                        <div className="isi">
                          <input
                            value={teks}
                            data-r={r}
                            data-c={c}
                            readOnly={!bisaIsi}
                            autoComplete="off"
                            aria-label={`Kehadiran ${s.nama}, pertemuan ${p.nomor}, ${tanggalPanjang(p.tanggal)}${kode ? `: ${TEKS_KODE[kode]}` : ': belum dicatat'}${catatanAsal ? `, ${catatanAsal.teks}` : ''}`}
                            aria-invalid={galat ? 'true' : undefined}
                            onChange={(e) => ubahSel(k, e.target.value, r, c)}
                            onBlur={(e) => rapikanSel(k, e.target.value)}
                            onPaste={(e) => tempel(e, r, c)}
                            onKeyDown={(e) => tombol(e, r, c)}
                          />
                          <span className="tanda">{galat && <span aria-hidden="true">!</span>}</span>
                          {bolehHapusIsian && kode && isianGuru(asal.get(k)) && (
                            <IconButton
                              className="hapus-isian"
                              size="small"
                              aria-label={`Hapus ${sebutanIsian(asal.get(k))}: ${s.nama}, pertemuan ${p.nomor}, ${tanggalPanjang(p.tanggal)}`}
                              title="Hapus isian"
                              onClick={() => mintaHapusIsian(r, c)}
                            >
                              <IconTrash size={16} aria-hidden="true" />
                            </IconButton>
                          )}
                          {catatanAsal?.tanda && <span className="asal" aria-hidden="true">{catatanAsal.tanda}</span>}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Box>

      {bisaIsi && (
        <BilahSimpan
          jumlahKotor={jumlahKotor}
          sibuk={sibuk}
          adaGalat={adaGalatLokal}
          onBuang={buang}
          onSimpan={mintaSimpan}
          labelSimpan="Simpan kehadiran"
        />
      )}


      <Dialog open={konfirmasiKosong > 0} onClose={() => setKonfirmasiKosong(0)} aria-labelledby="judul-kosongkan-kehadiran">
        <DialogTitle id="judul-kosongkan-kehadiran">Kosongkan catatan yang sudah tersimpan?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {konfirmasiKosong} catatan kehadiran yang sudah tersimpan akan dikosongkan (menjadi belum dicatat, bukan alpa).
            Catatan yang dikosongkan tidak bisa dikembalikan dari sini. Lanjutkan?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setKonfirmasiKosong(0)} autoFocus>Kembali</Button>
          <Button onClick={simpan} color="error" variant="contained">Kosongkan dan simpan</Button>
        </DialogActions>
      </Dialog>
      {dialogForm}
      {dialogHapus}
      {!readOnly && (
        <HapusIsianDialog
          buka={konfirmasiIsian.buka}
          sasaran={konfirmasiIsian.sasaran}
          sibuk={menghapusIsian}
          onHapus={hapusIsian}
          onTutup={() => { if (!kirimanIsian.current) setKonfirmasiIsian((lama) => ({ ...lama, buka: false })); }}
          onSelesaiTutup={sesudahTutupIsian}
        />
      )}
    </Stack>
  );
}

KehadiranPanel.propTypes = {
  kelasId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  siswa: PropTypes.array.isRequired,
  pertemuan: PropTypes.array.isRequired,
  lm: PropTypes.array.isRequired,
  kehadiran: PropTypes.array.isRequired,
  waktuSekolah: PropTypes.shape({
    zona: PropTypes.string,
    hari_ini: PropTypes.string,
    zona_bawaan: PropTypes.bool,
  }),
  readOnly: PropTypes.bool,
  kelolaMurid: PropTypes.bool,
  terkunci: PropTypes.bool,
  kehadiranTersedia: PropTypes.bool,
  onBerubah: PropTypes.func.isRequired,
  onAksesBerubah: PropTypes.func,
};
