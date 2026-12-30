// Kantin orang tua: saldo dan batas harian anak, serta riwayat dompet. Daftar dan pilihan anak (?anak=) sama dengan halaman
// wali lain yang memakai sesi web.
import { IconToolsKitchen2 } from '@tabler/icons-react';
import { useSelector } from 'react-redux';
import PageContainer from 'src/components/container/PageContainer';
import { pesanBaca } from 'src/apps/wali/kantin/dataKantin';
import { useAnakTerpilih } from 'src/components/wali-data/useAnakWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { Galat, Rangka } from 'src/apps/wali/data-anak/Keadaan';
import { JudulHalaman, KartuWali, Kosong } from 'src/apps/wali/pantau/komponen';
import BilahPilihAnak from 'src/apps/wali/pantau/BilahPilihAnak';
import IsiKantin from 'src/apps/wali/kantin/IsiKantin';
import PengembalianSaldoWali from 'src/apps/wali/kantin/PengembalianSaldoWali';
import PengembalianSaatMati from 'src/apps/kantin-gerbang/PengembalianSaatMati';
import { PESAN_KANTIN_MATI, semuaAnakMati } from 'src/apps/kantin-gerbang/aturanKantin';
import 'src/apps/wali/dasbor/beranda.css';
import 'src/apps/wali/kehadiran/kehadiran.css';
import 'src/apps/wali/kantin/kantin.css';

const KantinWali = () => {
  const terbatasDariSesi = useSelector((state) => Boolean(state.user?.aksesTerbatasRefund));
  const { list, anak, anakId, setAnakId, isLoading, isError, error, refetch } = useAnakTerpilih({ ambil: !terbatasDariSesi });
  const modeTerbatasRefund =
    terbatasDariSesi ||
    (error?.response?.status === 403 && error?.response?.data?.kode === 'AKSES_TERBATAS_REFUND');
  // Hanya `false` dari server yang menutup: tanpa dompet, isi saldo, atau batas harian untuk sekolah itu.
  const semuaMati = list?.length > 0 && list.every((a) => a.kantinAktif === false);
  const kantinTertutup = semuaMati || anak?.kantinAktif === false;
  let sub = 'Saldo jajan, riwayat belanja, dan batas harian anak.';
  if (modeTerbatasRefund) sub = 'Mode akses terbatas khusus pengembalian saldo murid lulus atau pindah.';
  else if (kantinTertutup) sub = 'Layanan kantin belum tersedia. Pengembalian saldo, bila ada, tetap dapat diurus di halaman ini.';
  // Panel pengembalian disaring hanya bila daftar anak sudah diketahui tanpa satu pun sekolah berkantin (termasuk tanpa
  // anak berjalan). Selagi daftar itu dimuat panel ditahan, supaya tidak tampil lalu hilang.
  const tanpaKantin = !modeTerbatasRefund && !(isError && !anak) && semuaAnakMati({ data: list });
  let pengembalian = <PengembalianSaldoWali />;
  if (!modeTerbatasRefund && isLoading) pengembalian = null;
  else if (tanpaKantin) pengembalian = <PengembalianSaatMati />;

  return (
    <PageContainer title="Kantin · Orang Tua / Wali" description="Dompet kantin anak">
      <div className="bw hal" style={VARIABEL}>
        <JudulHalaman
          judul={modeTerbatasRefund ? 'Pengembalian Saldo Kantin' : 'Kantin'}
          sub={sub}
        />
        {modeTerbatasRefund ? (
          <KartuWali>
            <Kosong ikon={IconToolsKitchen2}>
              Akun ini dibuka dalam mode terbatas khusus untuk mengurus pengembalian saldo kantin murid yang sudah lulus atau pindah.
            </Kosong>
          </KartuWali>
        ) : isLoading ? (
          <Rangka tinggi={[56, 190, 280]} />
        ) : isError && !anak ? (
          <Galat pesan={pesanBaca(error, 'Data anak gagal dimuat.')} onAksi={() => refetch()} />
        ) : !anak ? (
          <KartuWali>
            <Kosong ikon={IconToolsKitchen2}>Belum ada anak yang terhubung dengan akun ini. Silakan hubungi pihak sekolah.</Kosong>
          </KartuWali>
        ) : semuaMati ? (
          <KartuWali>
            <Kosong ikon={IconToolsKitchen2}>{PESAN_KANTIN_MATI}</Kosong>
          </KartuWali>
        ) : (
          <>
            <BilahPilihAnak
              daftar={list.map((a) => ({ id: a.id, nama: a.nama, sub: a.kelas?.nama }))}
              terpilih={anakId}
              onPilih={setAnakId}
              kelas={anak.kelas?.nama}
            />
            {anak.kantinAktif === false ? (
              <KartuWali>
                <Kosong ikon={IconToolsKitchen2}>Kantin belum diaktifkan untuk sekolah anak ini.</Kosong>
              </KartuWali>
            ) : (
              <IsiKantin key={anak.id} anak={anak} muatAnak={refetch} />
            )}
          </>
        )}
        {pengembalian}
      </div>
    </PageContainer>
  );
};

export default KantinWali;
