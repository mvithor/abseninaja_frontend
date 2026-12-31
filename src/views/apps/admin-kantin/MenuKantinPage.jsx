import { useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MenuItem } from '@mui/material';
import Alerts from 'src/components/alerts/Alerts';
import PageContainer from 'src/components/container/PageContainer';
import DialogKonfirmasi from 'src/components/dialog/DialogKonfirmasi';
import CustomSelect from 'src/components/forms/theme-elements/CustomSelect';
import Bingkai from 'src/components/ui/Bingkai';
import KepalaHalaman from 'src/components/ui/KepalaHalaman';
import { KolomCari } from 'src/components/ui/Alat';
import { TombolTambah } from 'src/apps/admin-sekolah/data-sekolah/bagian';
import 'src/apps/admin-kantin/kantinDesain.css';
import { muatUlangDaftarLayar } from 'src/components/berkas/muatUlangDaftar';
import useDebouncedValue from 'src/hooks/useDebouncedValue';
import usePesanAlert from 'src/hooks/usePesanAlert';
import { ekstrakInfoGalatUnggah } from 'src/utils/galatUnggah';
import {
  OPSI_MUTASI_TANPA_JEDA,
  catatHasilMutasiPadaKunci,
  penyimpanKunciHasilTidakPasti,
  useKunciHasilTidakPasti,
} from 'src/utils/hasilTidakPasti';
import { ambilDaftarMenu, buatMenuKantin, hapusMenuKantin, ubahMenuKantin } from 'src/apps/admin-kantin/api';
import {
  KATEGORI_MENU,
  KUNCI_KANTIN,
  bandingkanKirimanMenu,
  konteksKirimMenu,
  kunciSasaranMenu,
  pesanGalatKantin,
} from 'src/apps/admin-kantin/kantin';
import MenuFormDialog from 'src/apps/admin-kantin/menu/MenuFormDialog';
import useKirimSekali from 'src/apps/admin-kantin/useKirimSekali';
import MenuTable from 'src/apps/admin-kantin/menu/MenuTable';

const MenuKantinPage = () => {
  const userId = useSelector((state) => state.user.userId);
  const { unitAktif = true } = useOutletContext() || {};
  const queryClient = useQueryClient();
  const terpasangRef = useRef(true);
  // Penjaga sinkron: klik kedua dapat tiba sebelum render ulang menonaktifkan tombol.
  const mengirimRef = useRef(false);

  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [kategori, setKategori] = useState('');
  const qDebounced = useDebouncedValue(searchQuery, 300);

  const [success, setSuccess, kunciSukses] = usePesanAlert('');
  const [error, setError, kunciError] = usePesanAlert('');
  const [errorDialog, setErrorDialog] = useState('');
  const [statusUnggah, setStatusUnggah] = useState(null);
  const [galatUnggah, setGalatUnggah] = useState(null);
  const [dialogForm, setDialogForm] = useState({ buka: false, mode: 'buat', awal: null });
  const [targetHapus, setTargetHapus] = useState(null);

  useEffect(() => {
    terpasangRef.current = true;
    return () => {
      terpasangRef.current = false;
    };
  }, []);

  const paramsQuery = {
    page: page + 1,
    limit: rowsPerPage,
    ...(qDebounced.trim() ? { q: qDebounced.trim() } : {}),
    ...(kategori ? { kategori } : {}),
  };

  const menuQuery = useQuery({
    queryKey: [KUNCI_KANTIN.menu, userId, paramsQuery],
    queryFn: () => ambilDaftarMenu(paramsQuery),
    placeholderData: keepPreviousData,
  });

  const daftarKunciKueri = useMemo(() => [[KUNCI_KANTIN.menu, userId]], [userId]);
  // Kunci hidup di luar dialog: menutup atau membuka ulang dialog untuk sasaran yang sama tidak membukanya.
  const kunci = useKunciHasilTidakPasti(
    dialogForm.buka ? kunciSasaranMenu(userId, dialogForm.mode, dialogForm.awal?.id) : null,
    {
      daftarKunciKueri,
      buatCatatan: ({ konteks }) => ({
        keterangan: bandingkanKirimanMenu(
          konteks,
          queryClient
            .getQueriesData({ queryKey: [KUNCI_KANTIN.menu, userId], type: 'active' })
            .flatMap(([, data]) => data?.items || []),
        ),
      }),
    },
  );
  // Jawaban dari sesi sebelumnya (keluar atau ganti akun) tidak boleh menyentuh layar ini.
  const sesiSama = (konteks) => konteks?.sesiKunci === penyimpanKunciHasilTidakPasti.sesi();

  const simpanMutation = useMutation({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationKey: ['simpanMenuKantin'],
    // Sasaran ikut dalam variabel, bukan dibaca dari keadaan dialog saat dipanggil.
    mutationFn: ({ mode, id, payload }) => {
      const onStatus = (status) => {
        if (terpasangRef.current) setStatusUnggah(status);
      };
      return mode === 'ubah'
        ? ubahMenuKantin({ id, payload, onStatus })
        : buatMenuKantin(payload, { onStatus });
    },
    onSuccess: (res, { mode, id }, konteks) => {
      if (!sesiSama(konteks)) return;
      catatHasilMutasiPadaKunci({
        kunci: kunciSasaranMenu(userId, mode, id),
        hasilTidakPasti: false,
        sesi: konteks.sesiKunci,
      });
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.menu, userId] });
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      setGalatUnggah(null);
      setErrorDialog('');
      setError('');
      setSuccess(res?.msg || 'Menu kantin berhasil disimpan.');
      tutupDialog();
    },
    onError: (err, variabel, konteks) => {
      if (!sesiSama(konteks)) return;
      const info = ekstrakInfoGalatUnggah(err);
      if (!info.dibatalkan) {
        catatHasilMutasiPadaKunci({
          kunci: kunciSasaranMenu(userId, variabel.mode, variabel.id),
          hasilTidakPasti: info.hasilTidakPasti,
          pesan: info.pesan,
          konteks: konteksKirimMenu(variabel),
          sesi: konteks.sesiKunci,
        });
      }
      if (!terpasangRef.current) return;
      setStatusUnggah(null);
      if (info.dibatalkan) return;
      // Hasil belum pasti ditampilkan panel kunci yang menetap, bukan peringatan yang dapat ditutup.
      setGalatUnggah(info.hasilTidakPasti ? null : info);
      setErrorDialog('');
    },
    onSettled: () => {
      mengirimRef.current = false;
    },
  });

  const hapusMutation = useKirimSekali({
    ...OPSI_MUTASI_TANPA_JEDA,
    mutationFn: (id) => hapusMenuKantin(id),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.menu, userId] });
      setError('');
      setSuccess(res?.msg || 'Menu kantin berhasil dihapus.');
      setTargetHapus(null);
    },
    onError: (err) => {
      setSuccess('');
      setError(pesanGalatKantin(err, 'Gagal menghapus menu kantin.'));
      setTargetHapus(null);
    },
  });

  const items = menuQuery.data?.items || [];
  const total = menuQuery.data?.pagination?.total ?? items.length;

  const bukaDialogMenu = (mode, awal = null) => {
    setErrorDialog('');
    setStatusUnggah(null);
    setGalatUnggah(null);
    setDialogForm({ buka: true, mode, awal });
  };

  // Mode dan data awal dipertahankan supaya isi dialog tidak berganti selagi memudar.
  const tutupDialog = () => setDialogForm((lama) => ({ ...lama, buka: false }));

  const tutupDialogMenu = () => {
    if (mengirimRef.current || simpanMutation.isPending) return;
    setStatusUnggah(null);
    setGalatUnggah(null);
    tutupDialog();
  };

  const simpanMenu = (payload) => {
    if (mengirimRef.current || kunci.terkunci) return;
    mengirimRef.current = true;
    kunci.tutupCatatan();
    setGalatUnggah(null);
    setStatusUnggah(null);
    const { mode, awal } = dialogForm;
    simpanMutation.mutate({ mode, id: awal?.id, payload, awal });
  };

  // Daftar disaring ke nama yang dikirim agar menu yang mungkin sudah tersimpan terlihat di halaman pertama.
  const periksaDaftar = () => {
    if (mengirimRef.current || simpanMutation.isPending) return;
    const nama = (kunci.entri || kunci.catatan)?.konteks?.nama_menu;
    tutupDialogMenu();
    // Server membatasi parameter q 100 karakter, sedangkan nama menu boleh 150.
    setSearchQuery((nama || '').slice(0, 100));
    setKategori('');
    setPage(0);
    queryClient.invalidateQueries({ queryKey: [KUNCI_KANTIN.menu, userId] });
  };

  return (
    <PageContainer title="Katalog Menu Kantin" description="Kelola daftar menu makanan dan minuman kantin">
      <Bingkai kelas="ktn">
        <div className="ktn-badan">
          <KepalaHalaman
            judul="Katalog Menu Kantin"
            sub={[
              ...(menuQuery.data !== undefined && !menuQuery.isError ? [`${total} menu terdaftar`] : []),
              'Kelola daftar makanan, minuman, harga, dan ketersediaan untuk kasir POS.',
            ]}
          >
            <TombolTambah
              label="Tambah menu"
              nonaktif={!unitAktif}
              onClick={() => bukaDialogMenu('buat', null)}
            />
          </KepalaHalaman>

          <Alerts key={`${kunciSukses}-${kunciError}`} error={error} success={success} />

          <section className="ktn-kartu">
            <div className="ktn-bilah">
              <div className="ktn-bilah-kiri">
                <KolomCari
                  nilai={searchQuery}
                  onUbah={(val) => {
                    setSearchQuery(val);
                    setPage(0);
                  }}
                  petunjuk="Cari nama menu..."
                  label="Cari nama menu"
                />
                <CustomSelect
                  size="small"
                  displayEmpty
                  value={kategori}
                  onChange={(e) => {
                    setKategori(e.target.value);
                    setPage(0);
                  }}
                  sx={{ minWidth: 170 }}
                >
                  <MenuItem value="">Semua Kategori</MenuItem>
                  {KATEGORI_MENU.map((kat) => (
                    <MenuItem key={kat.kode} value={kat.kode}>
                      {kat.label}
                    </MenuItem>
                  ))}
                </CustomSelect>
              </div>
            </div>

            <MenuTable
              items={items}
              total={total}
              page={page}
              rowsPerPage={rowsPerPage}
              onChangePage={(_, newPage) => setPage(newPage)}
              onChangeRowsPerPage={(e) => {
                setRowsPerPage(parseInt(e.target.value, 10));
                setPage(0);
              }}
              onEdit={(item) => bukaDialogMenu('ubah', item)}
              onHapus={(item) => setTargetHapus(item)}
              unitAktif={unitAktif}
              isLoading={menuQuery.isLoading}
              isError={menuQuery.isError}
              errorMessage={pesanGalatKantin(menuQuery.error, 'Gagal memuat daftar menu kantin.')}
              onCobaLagi={() => menuQuery.refetch()}
            />
          </section>
        </div>
      </Bingkai>

      <MenuFormDialog
        buka={dialogForm.buka}
        mode={dialogForm.mode}
        awal={dialogForm.awal}
        sibuk={simpanMutation.isPending}
        statusUnggah={statusUnggah}
        galatUnggah={galatUnggah}
        errorServer={errorDialog}
        onMuatUlang={() => muatUlangDaftarLayar(queryClient, 'menuKantin')}
        onTutupGalatUnggah={() => setGalatUnggah(null)}
        entriKunci={kunci.entri}
        catatanKunci={kunci.catatan}
        onMuatUlangKunci={kunci.muatUlang}
        onTutupCatatan={kunci.tutupCatatan}
        onPeriksaDaftar={periksaDaftar}
        onSimpan={simpanMenu}
        onTutup={tutupDialogMenu}
      />

      <DialogKonfirmasi
        buka={Boolean(targetHapus)}
        judul={`Hapus menu ${targetHapus?.nama_menu || ''}?`}
        isi="Menu yang dihapus tidak akan muncul lagi di layar kasir POS. Riwayat transaksi sebelumnya tetap aman karena menyimpan snapshot harga dan nama menu."
        tombol="Hapus Menu"
        sibuk={hapusMutation.isPending}
        onKonfirmasi={() => hapusMutation.mutate(targetHapus.id)}
        onTutup={() => setTargetHapus(null)}
      />
    </PageContainer>
  );
};

export default MenuKantinPage;
