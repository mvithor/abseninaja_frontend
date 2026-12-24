// Pemilih semester layar jadwal dan penugasan di portal Waka, hanya bila server menandai `waka-semester-v1`. Semester
// aktif: layar berjalan seperti biasa. Semester berikutnya: isi dipasang ulang dengan simpanan kueri sendiri (data dua
// semester tidak pernah tercampur), bacaan yang disebut kontrak diberi `semester_id`, dan tiap tulisan membawa semester
// layar yang memulainya. Selama ada tulisan yang belum selesai, pilihan terkunci.
// Tulisan di ruang ini tidak pernah diantre: saat luring gagal seketika dan diulang pengguna. Tulisan yang diantre akan
// terkirim belakangan atas nama sesi yang berlaku saat itu, juga sesudah penanda semester ditarik.
import { Fragment, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button } from '@mui/material';
import Ikon from '../../../components/ui/Ikon.jsx';
import axiosInstance from '../../../utils/axiosInstance.js';
import { buatKlienKueri } from '../../../utils/klienKueri.js';
import { PORTAL_WAKA, aksesLayar } from '../../../portals/aksesLayar.js';
import { KonteksPilihSemester, KonteksSemesterSusun } from '../../../portals/konteksLayar.js';
import { labelSemester } from '../../agenda-akademik/aturanLaporanKalender.js';
import PemilihSemesterSusun from './PemilihSemesterSusun.jsx';
import { opsiSemester } from '../../../components/perangkat-ajar/useSemesterTerpilih.js';
import { WAKA_API } from '../../../components/perangkat-ajar/perangkatAjarConfig.js';
import {
  LAYAR_BERSEMESTER, konfigTulis, pasangSemester, semesterBerikutnya,
} from './semesterSusun.js';

const tanpaAntrean = (bawaan) => ({ ...bawaan, mutations: { ...bawaan.mutations, networkMode: 'always', retry: 0 } });

const RuangSemester = ({ kunci, semesterDidukung = false, children }) => {
  const [pilihan, setPilihan] = useState('');
  const navigate = useNavigate();
  const klienUtama = useQueryClient();
  // Satu simpanan per semester selama ruang ini terpasang: tulisan yang masih berjalan tetap tercatat dan memperbarui
  // simpanan semesternya walau layarnya sempat ditinggalkan.
  const [klienPerSemester] = useState(() => new Map());
  const bersemester = semesterDidukung && LAYAR_BERSEMESTER.includes(kunci);
  // Kunci dan bentuk sama dengan lencana menu dan halaman perangkat ajar, jadi daftarnya diminta sekali. Simpanan
  // dikosongkan saat keluar dan masuk akun, sehingga tidak perlu kunci per akun.
  const daftar = useQuery({ ...opsiSemester(WAKA_API), enabled: bersemester });
  const opsi = bersemester ? semesterBerikutnya(daftar.data) : [];
  const terpilih = opsi.find((s) => s.id === pilihan);
  const id = terpilih?.id ?? '';
  // Semester aktif di ruang: simpanan utama yang sama (data dan tulisan), hanya bawaan mutasinya yang berbeda.
  const klienAktif = useMemo(() => new QueryClient({
    queryCache: klienUtama.getQueryCache(),
    mutationCache: klienUtama.getMutationCache(),
    defaultOptions: tanpaAntrean(klienUtama.getDefaultOptions()),
  }), [klienUtama]);
  const klienSemester = useMemo(() => {
    if (!id) return null;
    if (!klienPerSemester.has(id)) {
      const baru = buatKlienKueri();
      baru.setDefaultOptions(tanpaAntrean(baru.getDefaultOptions()));
      klienPerSemester.set(id, baru);
    }
    const klien = klienPerSemester.get(id);
    klien.removeQueries(); // bacaan selalu dimuat ulang saat semester dibuka lagi
    return klien;
  }, [id, klienPerSemester]);
  const konfig = useMemo(() => (bersemester ? konfigTulis(id) : null), [bersemester, id]);
  // Efek tata letak: terpasang sebelum kueri di bawahnya berjalan.
  useLayoutEffect(() => (id ? pasangSemester(axiosInstance, id) : undefined), [id]);

  const semuaKlien = () => [klienUtama, ...klienPerSemester.values()];
  const adaTulisan = () => semuaKlien().some((k) => k.isMutating() > 0);
  const tertunda = useSyncExternalStore((ubah) => {
    const lepas = semuaKlien().map((k) => k.getMutationCache().subscribe(ubah));
    return () => lepas.forEach((fn) => fn());
  }, adaTulisan);

  const ganti = (e) => {
    // Dibaca langsung dari simpanan: tampilan terkunci bisa tertinggal sesaat dari tindakan pengguna.
    if (adaTulisan()) return;
    setPilihan(e.target.value);
    // Halaman tambah, ubah, dan rincian milik semester sebelumnya: kembali ke daftar.
    navigate(aksesLayar(PORTAL_WAKA).alamat(kunci));
  };

  const aktif = daftar.data?.find?.((s) => s?.is_aktif === true);
  // Ditaruh di kepala halaman layar (lihat HalamanPenyusunan): [pemilih, spanduk].
  const kepala = opsi.length > 0 ? [
    <PemilihSemesterSusun
      key="pemilih"
      value={id}
      onChange={ganti}
      disabled={tertunda}
      opsi={opsi}
      labelAktif={aktif ? labelSemester(aktif) : ''}
    />,
    id ? (
      <p className="js-info" key="spanduk">
        <Ikon nama="info" />
        <span>Sedang menyusun <b>{terpilih.label}</b>, semester yang belum aktif. Guru dan murid belum melihatnya.</span>
      </p>
    ) : null,
  ] : null;

  return (
    <>
      {bersemester && daftar.isError && (
        <Alert severity="warning" sx={{ mb: 2 }} action={<Button color="inherit" size="small" onClick={() => daftar.refetch()}>Coba lagi</Button>}>
          Daftar semester belum dapat dimuat.
        </Alert>
      )}
      <QueryClientProvider client={bersemester ? (klienSemester ?? klienAktif) : klienUtama}>
        <KonteksSemesterSusun.Provider value={konfig}>
          <KonteksPilihSemester.Provider value={kepala}>
            <Fragment key={id}>{children}</Fragment>
          </KonteksPilihSemester.Provider>
        </KonteksSemesterSusun.Provider>
      </QueryClientProvider>
    </>
  );
};

RuangSemester.propTypes = {
  kunci: PropTypes.string.isRequired,
  semesterDidukung: PropTypes.bool,
  children: PropTypes.node.isRequired,
};

export default RuangSemester;
