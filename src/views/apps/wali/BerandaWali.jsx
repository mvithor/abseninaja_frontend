// Beranda Orang Tua: sapaan, empat angka ringkas, kartu per anak, tugas, notifikasi, dan isian data anak.
import { useMemo } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { IconAlertCircle, IconCalendarCheck, IconPlus, IconRefresh } from '@tabler/icons-react';
import PageContainer from 'src/components/container/PageContainer';
import { salam } from 'src/components/glass/gayaDasbor';
import { formatTanggal, jenisGalatMobile, PESAN_KEADAAN, pesanMobile, tanggalHariIni } from 'src/components/wali-mobile/mobileConfig';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import {
  useAkunWali, useJadwalBeranda, useNamaAnakBeranda, useNotifikasi, useNotifSummary, useStatusBeranda, useTandaiNotif,
} from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { KartuSesiPantau } from 'src/apps/wali/pantau/komponen';
import { ISI_DATA_ANAK_SIAP, URL_DATA_ANAK, URL_WALI } from 'src/apps/wali/navWali';
import {
  jamZona, judulSapa, ringkasData, ringkasKehadiran, ringkasTugas, selisihServer, susunAnak, susunPelajaran,
} from 'src/apps/wali/dasbor/dataBeranda';
import { useIsianBeranda, useSekarang, useTugasIzin } from 'src/apps/wali/dasbor/useBeranda';
import { CATATAN_TERPOTONG, PENJELASAN } from 'src/apps/wali/dasbor/penjelasan';
import Ringkas from 'src/apps/wali/dasbor/Ringkas';
import KartuAnak from 'src/apps/wali/dasbor/KartuAnak';
import { KartuData, KartuNotif, KartuTugas } from 'src/apps/wali/dasbor/KartuBawah';
import 'src/apps/wali/dasbor/beranda.css';

const kapan = (kueri, timeZone) => (kueri?.dataUpdatedAt ? `Hari ini, ${jamZona(kueri.dataUpdatedAt, timeZone)}` : undefined);

const kotakTugas = (tugas, sumber) => {
  if (tugas.jumlah !== null) return { nilai: `${tugas.jumlah}${tugas.terpotong ? '+' : ''}`, satuan: 'tugas', sub: tugas.sub };
  let sub = 'Belum bisa dihitung';
  if (sumber.tanpaPilih) sub = 'Lihat di halaman Tugas';
  else if (sumber.gagalTugas.length) sub = 'Sebagian belum bisa dimuat';
  else if (sumber.memuatTugas) sub = 'Memuat';
  return { nilai: '–', sub };
};

const kotakIzin = ({ izin, izinKhususUtama, memuatIzin }) => {
  if (izin === null && memuatIzin) return { nilai: '–', sub: 'Memuat' };
  if (izin === null) return { nilai: '–', sub: izinKhususUtama ? 'Khusus wali utama' : 'Belum bisa dihitung' };
  return { nilai: izin, satuan: 'pengajuan', sub: izin ? 'Menunggu admin sekolah' : 'Tidak ada yang menunggu' };
};

const kotakData = ({ anak, daftar }) => {
  const r = ringkasData(anak);
  if (!r) return { nilai: '–', sub: daftar.isPending ? 'Memuat' : 'Belum bisa dihitung' };
  return { nilai: r.lengkap, satuan: `dari ${r.total}`, sub: 'bagian sudah lengkap' };
};

const Galat = ({ judul, pesan, onUlang }) => (
  <div className="err" role="alert">
    <span className="ico"><IconAlertCircle size={24} stroke={1.8} aria-hidden="true" /></span>
    <div className="tx"><b>{judul}</b>{pesan}</div>
    {onUlang && (
      <button type="button" className="btn" onClick={onUlang}><IconRefresh size={16} stroke={1.8} aria-hidden="true" />Coba lagi</button>
    )}
  </div>
);
Galat.propTypes = { judul: PropTypes.string.isRequired, pesan: PropTypes.string, onUlang: PropTypes.func };

const Rangka = () => {
  const baris = (tinggi, lebar) => <span className="sk" style={{ height: tinggi, width: lebar }} />;
  return (
    <>
      <div className="kt rangka" aria-hidden="true">{baris(24, '40%')}{baris(64)}{baris(18, '70%')}{baris(18, '55%')}{baris(18, '80%')}</div>
      <div className="gr2" aria-hidden="true">
        <div className="kt rangka">{baris(22, '35%')}{baris(18)}{baris(18, '75%')}</div>
        <div className="kt rangka">{baris(22, '35%')}{baris(18)}{baris(18, '75%')}</div>
      </div>
      <span className="vh" role="status">Memuat data anak</span>
    </>
  );
};

/** Bagian pemantauan (API mobile). Kartu isian data (`data`) diletakkan paling bawah. */
const Pantauan = ({ nama, anak, isian, timeZone, data }) => {
  const statusQ = useStatusBeranda();
  const jadwalQ = useJadwalBeranda();
  const notif = useNotifikasi({ tab: 'ALL' });
  const jumlahNotif = useNotifSummary();
  const tandai = useTandaiNotif();
  const sekarang = useSekarang();
  const sumber = useTugasIzin({ nama, anak, isian });

  if (nama.isPending) return <><Rangka />{data}</>;
  if (nama.isError && !nama.data) {
    const jenis = jenisGalatMobile(nama.error);
    return (
      <>
        <Galat
          judul="Data anak belum bisa dimuat"
          pesan={PESAN_KEADAAN[jenis] || pesanMobile(nama.error)}
          onUlang={PESAN_KEADAAN[jenis] ? undefined : () => nama.refetch()}
        />
        {data}
      </>
    );
  }

  const tugas = ringkasTugas(anak, sumber.perAnak, sekarang);
  // Jam server dipakai untuk "sedang berlangsung", supaya jam perangkat yang salah tidak menggeser pelajaran.
  const jamServer = sekarang + selisihServer(jadwalQ.data?.meta?.server_time, jadwalQ.dataUpdatedAt);
  const jadwal = new Map((jadwalQ.data?.anak || []).map((j) => [j.siswa?.id, j]));
  const infoTugas = tugas.terpotong ? { ...PENJELASAN.tugas, teks: PENJELASAN.tugas.teks + CATATAN_TERPOTONG } : PENJELASAN.tugas;
  const kotak = [
    { tujuan: `${URL_WALI}/kehadiran`, label: 'Kehadiran hari ini', ...ringkasKehadiran(anak), info: PENJELASAN.hadir, diperbarui: kapan(statusQ, timeZone) },
    { tujuan: `${URL_WALI}/tugas`, label: 'Tugas tertunda', ...kotakTugas(tugas, sumber), info: infoTugas },
    { tujuan: `${URL_WALI}/izin`, label: 'Izin dan sakit', ...kotakIzin(sumber), info: PENJELASAN.izin },
    ...(isian ? [{ tujuan: URL_DATA_ANAK, label: 'Data anak', ...kotakData(isian), info: PENJELASAN.data, diperbarui: kapan(isian.daftar, timeZone) }] : []),
  ];
  const satu = anak.length === 1;

  return (
    <>
      {anak.length === 0 ? (
        <Galat judul="Belum ada anak yang terhubung" pesan={PESAN_KEADAAN['tanpa-anak']} />
      ) : (
        <>
          <Ringkas kotak={kotak} />
          <div className={`kc${satu ? ' one' : ''}`}>
            {anak.map((a) => {
              const t = sumber.perAnak[a.id];
              return (
                <KartuAnak
                  key={a.id}
                  anak={a}
                  satu={satu}
                  pelajaran={susunPelajaran(jadwal.get(a.id), jamServer)}
                  memuatJadwal={Boolean(jadwalQ.isPending)}
                  galatJadwal={Boolean(jadwalQ.isError) && !jadwalQ.data}
                  tugas={t ? `${t.tertunda}${t.terpotong ? '+' : ''}` : null}
                  nilai={isian?.agregat?.[a.id]?.nilai}
                  waliKelas={isian?.agregat?.[a.id]?.waliKelas}
                  diperbarui={kapan(statusQ, timeZone)}
                />
              );
            })}
          </div>
        </>
      )}
      <div className="gr2">
        <KartuTugas
          tugas={tugas}
          memuat={sumber.memuatTugas}
          tanpaPilih={sumber.tanpaPilih}
          tanpaAnak={anak.length === 0}
          gagal={sumber.gagalTugas}
          onUlang={sumber.ulangTugas}
        />
        <KartuNotif
          daftar={(notif.data?.pages?.[0] || []).slice(0, 4)}
          belumDibaca={jumlahNotif.data?.data?.semua?.unread ?? null}
          memuat={Boolean(notif.isPending)}
          galat={Boolean(notif.isError) && !notif.data}
          sekarang={sekarang}
          timeZone={timeZone}
          onBaca={(id) => tandai.satu?.mutate(id)}
          diperbarui={kapan(notif, timeZone)}
        />
      </div>
      {data}
    </>
  );
};
Pantauan.propTypes = {
  nama: PropTypes.object.isRequired, anak: PropTypes.array.isRequired, isian: PropTypes.object, timeZone: PropTypes.string, data: PropTypes.node,
};

const BerandaIsi = ({ isian = null }) => {
  const { status: sesi, pesan, timeZone } = useSesiMobile();
  const user = useSelector((state) => state.user);
  const nama = useNamaAnakBeranda();
  const statusQ = useStatusBeranda();
  const akun = useAkunWali();
  const anak = useMemo(() => susunAnak(nama.data, statusQ.data), [nama.data, statusQ.data]);
  const aktif = sesi === 'aktif';
  const diperbarui = statusQ.dataUpdatedAt ? `Diperbarui ${jamZona(statusQ.dataUpdatedAt, timeZone)}` : (aktif && 'Memuat');

  const data = isian && (
    <KartuData
      anak={isian.anak}
      memuat={Boolean(isian.daftar.isPending)}
      galat={Boolean(isian.daftar.isError) && !isian.daftar.data}
      onUlang={() => isian.daftar.refetch?.()}
      diperbarui={kapan(isian.daftar, timeZone)}
    />
  );

  return (
    <PageContainer title="Beranda · Orang Tua / Wali" description="Pantau kehadiran, tugas, dan data anak">
      <div className="bw hal" style={VARIABEL}>
        <div className="kepala">
          <div>
            <h1 className="ju">{judulSapa(salam(timeZone), akun.data, user?.name)}</h1>
            <div className="sub">
              <span>{formatTanggal(tanggalHariIni(timeZone), { hari: true, panjang: true })}</span>
              {diperbarui && <><span aria-hidden="true">·</span><span>{diperbarui}</span></>}
            </div>
          </div>
          <div className="acts">
            <Link className="btn" to={`${URL_WALI}/kehadiran`}><IconCalendarCheck size={16} stroke={1.8} aria-hidden="true" />Rekap kehadiran</Link>
            <Link className="btn pri" to={`${URL_WALI}/izin/ajukan`}><IconPlus size={16} stroke={1.8} aria-hidden="true" />Ajukan izin</Link>
          </div>
        </div>
        {aktif ? (
          <Pantauan nama={nama} anak={anak} isian={isian} timeZone={timeZone} data={data} />
        ) : (
          <>
            <KartuSesiPantau sesi={sesi} pesan={pesan} />
            {data}
          </>
        )}
      </div>
    </PageContainer>
  );
};
BerandaIsi.propTypes = { isian: PropTypes.object };

const BerandaDenganIsian = () => {
  const isian = useIsianBeranda();
  return <BerandaIsi isian={isian} />;
};

const BerandaWali = () => (ISI_DATA_ANAK_SIAP ? <BerandaDenganIsian /> : <BerandaIsi />);

export default BerandaWali;
