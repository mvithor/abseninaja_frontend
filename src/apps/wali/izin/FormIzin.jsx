// Formulir izin atau sakit, dipakai dialog pengajuan dan panel tanggal di kalender. Bidang yang dikirim dan aturan
// validasinya sama dengan `validasiIzin`; tanggal libur tidak diperiksa karena server tidak memeriksanya.
import { useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { IconAlertCircle, IconCalendarEvent, IconPaperclip, IconSend, IconUpload, IconX } from '@tabler/icons-react';
import { daftarGalatServer, KATEGORI_IZIN, MAKS_ALASAN, pesanMobile, tanggalHariIni, validasiIzin } from 'src/components/wali-mobile/mobileConfig';
import { useAjukanIzin, useAnakIzin, useJenisIzin } from 'src/components/wali-mobile/useMobileWali';
import TombolTanggal from 'src/components/forms/pemilih/TombolTanggal';
import { KeadaanPantau } from 'src/apps/wali/pantau/komponen';
import { simpanIzinLokal } from 'src/apps/wali/pantau/izinLokal';
import { rekamSesi } from 'src/utils/cacheSesi';
import { bentrokIzin, hariKerjaBerikut, jumlahHari, rentangPendek, tambahHari, tanggalPanjang, tanggalSingkat } from './dataKalender';

const KETERANGAN_JENIS = { Izin: 'Ada keperluan', Sakit: 'Anak kurang sehat' };

const Galat = ({ teks }) =>
  teks ? (
    <div className="izem" role="alert">
      <IconAlertCircle size={14} stroke={1.8} aria-hidden="true" />
      {teks}
    </div>
  ) : null;
Galat.propTypes = { teks: PropTypes.string };

/** Pilihan tunggal berbentuk kartu berisi radio asli. */
export const Pilihan = ({ nama, judul, opsi, nilai, onUbah, galat, kelas = '' }) => (
  <div>
    <fieldset className={`fld izfs ${kelas}${galat ? ' bad' : ''}`} aria-invalid={Boolean(galat)}>
      <legend>{judul}</legend>
      <div className="izpil">
        {opsi.map((o) => (
          <label className="opt" key={o.nilai}>
            <input type="radio" name={nama} value={o.nilai} checked={String(o.nilai) === String(nilai)} onChange={() => onUbah(o.nilai)} />
            <span>
              {o.label}
              {o.ket && <small>{o.ket}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
    <Galat teks={galat} />
  </div>
);
Pilihan.propTypes = { nama: PropTypes.string.isRequired, judul: PropTypes.string.isRequired, opsi: PropTypes.array.isRequired, nilai: PropTypes.any, onUbah: PropTypes.func.isRequired, galat: PropTypes.string, kelas: PropTypes.string };

export const Formulir = ({ anak, jenis, timeZone, userId, siswaAwal, tanggalAwal, jumlahAnak = 0, pengajuan, onGantiAnak, onTerkirim, onBatal, dialog = false }) => {
  const kirim = useAjukanIzin();
  const fileRef = useRef(null);
  // `isPending` baru berubah pada render berikutnya: tanpa kunci ini dua Enter cepat membuat dua pengajuan.
  const mengirim = useRef(false);
  const uid = useId();
  const hariIni = tanggalHariIni(timeZone);
  const berikut = hariKerjaBerikut(hariIni);
  const awal = (siswaId) => {
    const pilihan = anak.some((a) => a.id === siswaId) ? siswaId : '';
    return { siswa_id: anak.length === 1 ? anak[0].id : pilihan, status_kehadiran_id: '', kategori_izin: 'Lainnya', tanggal_mulai: tanggalAwal || hariIni, tanggal_selesai: tanggalAwal || hariIni, alasan: '', lampiran: null };
  };
  const [f, setF] = useState(() => awal(siswaAwal));
  const [pilihTanggal, setPilihTanggal] = useState(() => Boolean(tanggalAwal) && tanggalAwal !== hariIni && tanggalAwal !== berikut);
  const [galat, setGalat] = useState({});
  const [galatServer, setGalatServer] = useState([]);
  const [acuan, setAcuan] = useState(siswaAwal);

  // Anak di halaman berganti (bukan lewat formulir ini): isian untuk anak sebelumnya tidak terbawa.
  if (acuan !== siswaAwal) {
    setAcuan(siswaAwal);
    if (siswaAwal && siswaAwal !== f.siswa_id) {
      setF(awal(siswaAwal));
      setPilihTanggal(false);
      setGalat({});
      setGalatServer([]);
    }
  }

  const set = (k, v) => {
    setF((p) => ({ ...p, [k]: v, ...(k === 'tanggal_mulai' && p.tanggal_selesai < v ? { tanggal_selesai: v } : {}) }));
    setGalat((p) => ({ ...p, [k]: undefined }));
  };
  const jenisDipilih = jenis.find((j) => String(j.id) === String(f.status_kehadiran_id));
  const adalahIzin = jenisDipilih?.nama_status === 'Izin';

  const satuHari = f.tanggal_mulai === f.tanggal_selesai;
  let cepat = 'pilih';
  if (!pilihTanggal && satuHari && f.tanggal_mulai === hariIni) cepat = 'hari';
  else if (!pilihTanggal && satuHari && f.tanggal_mulai === berikut) cepat = 'besok';
  const pakaiCepat = (kode) => {
    setPilihTanggal(kode === 'pilih');
    if (kode === 'pilih') return;
    const tanggal = kode === 'hari' ? hariIni : berikut;
    setF((p) => ({ ...p, tanggal_mulai: tanggal, tanggal_selesai: tanggal }));
    setGalat((p) => ({ ...p, tanggal_mulai: undefined, tanggal_selesai: undefined }));
  };
  const banyakHari = jumlahHari(f.tanggal_mulai, f.tanggal_selesai);
  // Hanya untuk anak yang daftar pengajuannya sudah ada di halaman; anak lain tidak diminta.
  const bentrok = pengajuan && pengajuan.siswaId === f.siswa_id && banyakHari ? bentrokIzin(pengajuan.daftar, f.tanggal_mulai, f.tanggal_selesai) : null;

  const ajukan = async (e) => {
    e.preventDefault();
    if (mengirim.current) return;
    setGalatServer([]);
    const g = validasiIzin(f);
    setGalat(g);
    if (Object.keys(g).length) return;
    const fd = new FormData();
    fd.append('siswa_id', f.siswa_id);
    fd.append('tanggal_mulai', f.tanggal_mulai);
    fd.append('tanggal_selesai', f.tanggal_selesai);
    fd.append('status_kehadiran_id', String(f.status_kehadiran_id));
    if (adalahIzin) fd.append('kategori_izin', f.kategori_izin);
    if (f.alasan.trim()) fd.append('alasan', f.alasan.trim());
    if (f.lampiran) fd.append('lampiran', f.lampiran);
    const masihSah = rekamSesi();
    mengirim.current = true;
    try {
      const res = await kirim.mutateAsync(fd);
      // Akun berganti selagi mengirim: jangan menyimpan atau menampilkan apa pun untuk akun yang baru.
      if (!masihSah()) return;
      simpanIzinLokal(userId, res?.data || { id: `lokal-${Date.now()}`, tanggal_mulai: f.tanggal_mulai, tanggal_selesai: f.tanggal_selesai }, { jenis: jenisDipilih?.nama_status, nama_anak: anak.find((a) => a.id === f.siswa_id)?.nama, siswa_id: f.siswa_id });
      onTerkirim({ pesan: res?.msg || 'Perizinan berhasil diajukan.', siswaId: f.siswa_id, tanggal: f.tanggal_mulai, id: res?.data?.id });
    } catch (err) {
      if (!masihSah()) return;
      const daftar = daftarGalatServer(err);
      setGalatServer(daftar.length ? daftar : [err?.response?.status === 415 ? 'Tipe lampiran tidak didukung. Gunakan PDF, JPG, atau PNG.' : pesanMobile(err, 'Pengajuan gagal dikirim.')]);
    } finally {
      mengirim.current = false;
    }
  };

  const chip = (kode, judul, ket) => (
    <button type="button" className="izchip" aria-pressed={cepat === kode} onClick={() => pakaiCepat(kode)}>
      <b>{judul}</b>
      <small>{ket}</small>
    </button>
  );

  const isian = (
    <div className="izform">
      {galatServer.length > 0 && (
        <div className="izalert" role="alert">
          <IconAlertCircle size={18} stroke={1.8} aria-hidden="true" />
          <span>
            <b>Pengajuan belum terkirim</b>
            {galatServer.length === 1 ? galatServer[0] : <ul>{galatServer.map((x) => <li key={x}>{x}</li>)}</ul>}
          </span>
        </div>
      )}
      {(anak.length > 1 || jumlahAnak > 1) && (
        <Pilihan nama={`${uid}-anak`} judul="Untuk anak" opsi={anak.map((a) => ({ nilai: a.id, label: a.nama }))} nilai={f.siswa_id} onUbah={(v) => { set('siswa_id', v); onGantiAnak?.(v); }} galat={galat.siswa_id} />
      )}
      <Pilihan nama={`${uid}-jenis`} judul="Jenis" opsi={jenis.map((j) => ({ nilai: j.id, label: j.nama_status, ket: KETERANGAN_JENIS[j.nama_status] }))} nilai={f.status_kehadiran_id} onUbah={(v) => set('status_kehadiran_id', v)} galat={galat.status_kehadiran_id} />
      {adalahIzin && (
        <Pilihan nama={`${uid}-kategori`} judul="Keperluan" kelas="tiga" opsi={KATEGORI_IZIN.map((k) => ({ nilai: k, label: k }))} nilai={f.kategori_izin} onUbah={(v) => set('kategori_izin', v)} />
      )}
      <fieldset className="fld izfs">
        <legend>Tanggal tidak masuk</legend>
        <div className="izchips">
          {chip('hari', 'Hari ini', tanggalSingkat(hariIni))}
          {chip('besok', berikut === tambahHari(hariIni, 1) ? 'Besok' : 'Senin', tanggalSingkat(berikut))}
          {chip('pilih', 'Pilih tanggal', 'Bisa beberapa hari')}
        </div>
        {cepat === 'pilih' && (
          <div className="izdua">
            <div className={`fld${galat.tanggal_mulai ? ' bad' : ''}`}>
              <label htmlFor={`${uid}-dari`}>Mulai</label>
              <TombolTanggal id={`${uid}-dari`} label="Mulai" nilai={f.tanggal_mulai} onChange={(v) => set('tanggal_mulai', v)} aria-invalid={Boolean(galat.tanggal_mulai)} />
            </div>
            <div className={`fld${galat.tanggal_selesai ? ' bad' : ''}`}>
              <label htmlFor={`${uid}-sampai`}>Sampai</label>
              <TombolTanggal id={`${uid}-sampai`} label="Sampai" min={f.tanggal_mulai} nilai={f.tanggal_selesai} onChange={(v) => set('tanggal_selesai', v)} aria-invalid={Boolean(galat.tanggal_selesai)} />
            </div>
          </div>
        )}
        <Galat teks={galat.tanggal_mulai} />
        <Galat teks={galat.tanggal_selesai} />
        <div aria-live="polite">
          {banyakHari > 0 && (
            <p className="izhit">
              <IconCalendarEvent size={16} stroke={1.8} aria-hidden="true" />
              <span><b>{`${banyakHari} hari`}</b>{satuHari ? `, ${tanggalPanjang(f.tanggal_mulai)}` : ''}</span>
            </p>
          )}
          {bentrok && (
            <p className="izwarn" role="status">
              <IconAlertCircle size={16} stroke={1.8} aria-hidden="true" />
              <span>{`Sudah ada pengajuan ${bentrok.jenis.toLowerCase()} untuk ${rentangPendek(bentrok.mulai, bentrok.selesai)} (${bentrok.status.toLowerCase()}). Periksa dulu agar tidak terkirim dua kali.`}</span>
            </p>
          )}
        </div>
      </fieldset>
      <div className={`fld${galat.alasan ? ' bad' : ''}`}>
        <label className="izlb" htmlFor={`${uid}-alasan`}>Keterangan <span className="izops">boleh dikosongkan</span></label>
        <textarea className="txa" id={`${uid}-alasan`} rows={3} value={f.alasan} onChange={(e) => set('alasan', e.target.value.slice(0, MAKS_ALASAN + 50))} placeholder="Contoh: Demam sejak semalam, sudah dibawa ke puskesmas." aria-invalid={Boolean(galat.alasan)} />
        <div className="izcnt">{`${f.alasan.length}/${MAKS_ALASAN}`}</div>
        <Galat teks={galat.alasan} />
      </div>
      <div className="fld">
        <span className="izlb">Surat atau bukti <span className="izops">boleh dikosongkan</span></span>
        <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={(e) => { set('lampiran', e.target.files?.[0] || null); e.target.value = ''; }} />
        {f.lampiran ? (
          <div className="izfile">
            <IconPaperclip size={18} stroke={1.8} aria-hidden="true" />
            <span>
              <b>{f.lampiran.name}</b>
              <small>{`${Math.max(1, Math.round(f.lampiran.size / 1024))} KB`}</small>
            </span>
            <button type="button" className="ib" aria-label="Hapus lampiran" onClick={() => set('lampiran', null)}>
              <IconX size={18} stroke={1.8} aria-hidden="true" />
            </button>
          </div>
        ) : (
          <button type="button" className="izdrop" onClick={() => fileRef.current?.click()}>
            <IconUpload size={20} stroke={1.8} aria-hidden="true" />
            <span>
              <b>Pilih berkas atau foto surat</b>
              <small>PDF, JPG, atau PNG. Maksimal 5 MB.</small>
            </span>
          </button>
        )}
        <Galat teks={galat.lampiran} />
      </div>
    </div>
  );

  const tombol = (
    <button type="submit" className={`btn-p${dialog ? '' : ' izfull'}`} disabled={kirim.isPending}>
      {kirim.isPending ? <span className="spin" aria-hidden="true" /> : <IconSend size={18} stroke={1.8} aria-hidden="true" />}
      {kirim.isPending ? 'Mengirim' : 'Kirim pengajuan'}
    </button>
  );

  if (!dialog) {
    return (
      <form noValidate onSubmit={ajukan}>
        {isian}
        {tombol}
      </form>
    );
  }
  return (
    <form className="izlembar" noValidate onSubmit={ajukan}>
      <div className="dlg-b">{isian}</div>
      <div className="dlg-f">
        <button type="button" className="btn-t" onClick={onBatal}>Batal</button>
        {tombol}
      </div>
    </form>
  );
};
Formulir.propTypes = {
  anak: PropTypes.array.isRequired,
  jenis: PropTypes.array.isRequired,
  timeZone: PropTypes.string,
  userId: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  siswaAwal: PropTypes.string,
  tanggalAwal: PropTypes.string,
  jumlahAnak: PropTypes.number,
  pengajuan: PropTypes.shape({ siswaId: PropTypes.string, daftar: PropTypes.array }),
  onGantiAnak: PropTypes.func,
  onTerkirim: PropTypes.func.isRequired,
  onBatal: PropTypes.func,
  dialog: PropTypes.bool,
};

/** Memuat daftar anak yang boleh diajukan dan jenis izin, lalu menampilkan formulirnya. */
const FormIzin = (props) => {
  const qAnak = useAnakIzin();
  const qJenis = useJenisIzin();
  const muat = (
    <KeadaanPantau query={qAnak} kosong={(d) => !d?.data?.length} pesanKosong="Belum ada anak yang dapat diajukan izin." tinggi={320}>
      {(dAnak) => (
        <KeadaanPantau query={qJenis} kosong={(d) => !d?.data?.length} pesanKosong="Jenis izin belum diatur sekolah." tinggi={320}>
          {(dJenis) => <Formulir {...props} anak={dAnak.data} jenis={dJenis.data} />}
        </KeadaanPantau>
      )}
    </KeadaanPantau>
  );
  // Dialog: keadaan memuat, galat, dan kosong butuh bantalan isi dialog; formulirnya membawa bantalan sendiri.
  const siap = qAnak.data?.data?.length && qJenis.data?.data?.length && !qAnak.isError && !qJenis.isError;
  return props.dialog && !siap ? <div className="dlg-b">{muat}</div> : muat;
};
FormIzin.propTypes = { dialog: PropTypes.bool };

export default FormIzin;
