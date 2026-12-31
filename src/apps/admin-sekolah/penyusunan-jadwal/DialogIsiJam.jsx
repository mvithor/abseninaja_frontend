// Isi atau ubah satu jam pelajaran (rancangan "isi"). Guru mengikuti mata pelajaran yang dipilih.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Ikon from '../../../components/ui/Ikon.jsx';
import axiosInstance from '../../../utils/axiosInstance.js';
import { useKonfigSemester, useLayar } from '../../../portals/konteksLayar.js';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { muatUlangAngkaDasbor } from '../kunciAngkaDasbor.js';
import { PESAN_DATA_BERUBAH, dataBerubah, denganVersi } from '../versiData.js';
import { DialogJadwal, GalatDialog, KakiDialog, Subjek } from './Bagian.jsx';
import { susunNonKbmHari } from '../jadwal-mapel/barisNonKbm.js';
import {
  KBM, barisDiSel, daftar, guruSibuk, jamOffering, kunciSel, pengampuPerOffering, pesanGalat, petaJadwal,
} from './susun.js';
import { opsiSusunan, segarkanSusunan } from './useSusunan.js';

const API = '/api/v1/admin-sekolah';
const JALUR = `${API}/jadwal-mapel`;

/**
 * Jam bukan pelajaran yang ikut disimpan, dengan syarat yang sama seperti jalur lain: hanya untuk hari yang belum punya
 * jadwal di kelas ini, dan hanya jam yang belum tersimpan. Paling banyak dua bacaan.
 */
async function nonKbmHari({ kelasId, hariId, dipilih }) {
  const tersedia = daftar((await axiosInstance.get(`${API}/dropdown/hari/tersedia?kelas_id=${kelasId}`)).data?.data);
  const hari = tersedia.find((h) => String(h.id) === String(hariId));
  if (!hari) return [];
  const jalur = `${JALUR}/terpakai?kelas_id=${kelasId}&hari_id=${hariId}&includeAll=true`;
  const waktu = daftar((await axiosInstance.get(jalur)).data?.data);
  return susunNonKbmHari({
    hari,
    waktu: waktu.map((w) => ({ ...w, hari_id: hari.id })),
    terpakai: waktu.filter((w) => w.terpakai === true).map((w) => w.id),
    dipilih,
  });
}

/** `isi`: baris jadwal yang sudah ada di jam ini, atau null. */
const DialogIsiJam = ({ kelas, hari, jam, isi: isiAwal, jadwal, offering, guruMapel, onTutup }) => {
  const navigate = useNavigate();
  const layar = useLayar('jadwal-mapel');
  const konfig = useKonfigSemester();
  const queryClient = useQueryClient();
  const toast = useToast();

  const pengampu = pengampuPerOffering(guruMapel);
  const sibukDi = guruSibuk(jadwal, hari.nama, jam.mulai, kelas);
  // Satu pilihan per pengampu; mapel tanpa guru tampil tetapi tidak bisa dipilih.
  const pilihan = offering.filter((o) => o.nama_kelas === kelas).flatMap((o) => (
    pengampu.get(String(o.id))?.map((g) => ({ kunci: String(g.id), o, guru: g })) ?? [{ kunci: `tanpa-${o.id}`, o, guru: null }]
  ));
  const kunciBaris = (baris) => pilihan.find(
    (p) => baris && p.o.kode_offering === baris.kode_offering && p.guru?.nama_guru === baris.nama_guru,
  )?.kunci ?? '';
  // Potret baris saat dialog dibuka: versinya hanya berganti sesudah pengguna diberi tahu (lihat `gagal`).
  const [isi, setIsi] = useState(isiAwal);
  const [pilih, setPilih] = useState(() => kunciBaris(isiAwal));
  const [lanjut, setLanjut] = useState(false);
  const [galat, setGalat] = useState('');
  const dipilih = pilihan.find((p) => p.kunci === pilih);

  const sesudah = hari.jam[hari.jam.findIndex((w) => w.id === jam.id) + 1];
  const bisaLanjut = !isi && dipilih?.guru && sesudah?.jenis === KBM
    && !petaJadwal(jadwal).has(kunciSel(kelas, hari.nama, sesudah.mulai))
    && !guruSibuk(jadwal, hari.nama, sesudah.mulai, kelas).has(dipilih.guru.nama_guru);

  const selesai = () => {
    segarkanSusunan(queryClient);
    muatUlangAngkaDasbor(queryClient);
  };
  const gagal = (cadangan) => (err) => {
    // Jam yang sudah dihapus sesi lain dijawab 404: datanya sama basinya dengan versi usang.
    if (dataBerubah(err) || (isi && err?.response?.status === 404)) {
      selesai();
      setGalat(PESAN_DATA_BERUBAH);
      return muatTerbaru();
    }
    setGalat(pesanGalat(err, cadangan));
    return undefined;
  };
  // Sesudah versi ditolak, dialog menampilkan isi jam ini yang sekarang supaya diperiksa sebelum disimpan lagi.
  const muatTerbaru = () => queryClient.fetchQuery({ ...opsiSusunan('jadwal'), staleTime: 0 }).then((baru) => {
    const diSel = barisDiSel(baru, kelas, hari.nama, jam.mulai);
    const kini = diSel.find((r) => r.id === isi?.id) ?? (diSel.length === 1 ? diSel[0] : null);
    setIsi(kini);
    setPilih(kunciBaris(kini));
    setLanjut(false);
  }).catch(() => setGalat(`${PESAN_DATA_BERUBAH} Data terbaru belum dapat dimuat, tutup lalu buka lagi jam ini.`));

  const simpan = useMutation({
    mutationFn: async () => {
      const baris = (w) => ({ hari_id: hari.id, waktu_id: w.id, offering_id: dipilih.o.id, guru_id: dipilih.guru.id });
      if (isi) return (await axiosInstance.put(denganVersi(`${JALUR}/${isi.id}`, isi.versi), baris(jam), konfig)).data;
      const jamDiisi = lanjut && bisaLanjut ? [jam, sesudah] : [jam];
      const lain = await nonKbmHari({ kelasId: dipilih.o.kelas_id, hariId: hari.id, dipilih: jamDiisi.map((w) => w.id) });
      return (await axiosInstance.post(JALUR, { jadwal: [...jamDiisi.map(baris), ...lain] }, konfig)).data;
    },
    onMutate: () => setGalat(''),
    onSuccess: () => {
      selesai();
      const n = !isi && lanjut && bisaLanjut ? 2 : 1;
      toast({ judul: 'Jadwal disimpan', teks: `${dipilih.o.nama_mapel} masuk ${n} jam di kelas ${kelas}.` });
      onTutup();
    },
    onError: gagal('Terjadi kesalahan saat menyimpan jadwal.'),
  });

  const kosongkan = useMutation({
    mutationFn: async () => (await axiosInstance.delete(denganVersi(`${JALUR}/${isi.id}`, isi.versi), konfig)).data,
    onMutate: () => setGalat(''),
    onSuccess: () => {
      selesai();
      toast({ judul: 'Jam dikosongkan', teks: `${isi.mata_pelajaran} dilepas dari kelas ${kelas}.` });
      onTutup();
    },
    onError: gagal('Terjadi kesalahan saat menghapus data jadwal mapel.'),
  });

  const sibuk = simpan.isPending || kosongkan.isPending;

  return (
    <DialogJadwal
      lebar={640}
      onTutup={onTutup}
      sibuk={sibuk}
      judul={isi ? 'Ubah jam pelajaran' : 'Isi jam pelajaran'}
      sub="Guru mengikuti mata pelajaran yang dipilih"
      kaki={(
        <KakiDialog
          kiri={isi ? (
            <>
              <button type="button" className="dabt js-hapus" onClick={() => kosongkan.mutate()} disabled={sibuk}>
                Kosongkan jam ini
              </button>
              <button type="button" className="js-ln js-n" onClick={() => navigate(layar.alamat(`jadwal-mapel/edit/${isi.id}`))}>
                Pindahkan jam
              </button>
            </>
          ) : null}
          onBatal={onTutup}
          onSimpan={() => simpan.mutate()}
          sibuk={sibuk}
          bisa={Boolean(dipilih?.guru)}
        />
      )}
    >
      <Subjek ikon="jam" judul={`Kelas ${kelas}`} anak={`${hari.nama}, ${jam.mulai} - ${jam.selesai}`} />
      <div className="js-ls" role="radiogroup" aria-label="Mata pelajaran">
        {pilihan.map((p) => {
          const lain = p.guru ? sibukDi.get(p.guru.nama_guru) : null;
          const n = jamOffering(jadwal, p.o.kode_offering);
          let ket = n ? `${n} jam minggu ini` : 'Belum masuk jadwal';
          if (!p.guru) ket = 'Belum ada guru';
          else if (lain && p.kunci !== pilih) ket = `Guru sedang di ${lain}`;
          return (
            <button
              type="button" key={p.kunci} className="js-o" role="radio" aria-checked={p.kunci === pilih}
              disabled={!p.guru || Boolean(lain && p.kunci !== pilih)} onClick={() => setPilih(p.kunci)}
            >
              <i aria-hidden="true" />
              <span><b>{p.o.nama_mapel}</b><small>{p.guru?.nama_guru ?? 'Pilih guru di Guru Mata Pelajaran'}</small></span>
              <em>{ket}</em>
            </button>
          );
        })}
        {!pilihan.length && <p className="js-pt">Belum ada mata pelajaran di kelas ini.</p>}
      </div>
      {bisaLanjut && (
        <button type="button" className="js-cek" role="checkbox" aria-checked={lanjut} onClick={() => setLanjut(!lanjut)}>
          <i aria-hidden="true">{lanjut && <Ikon nama="check" s={14} w={2.6} />}</i>
          <span>{`Isi juga jam berikutnya, ${sesudah.mulai} - ${sesudah.selesai}`}</span>
        </button>
      )}
      <GalatDialog pesan={galat} />
    </DialogJadwal>
  );
};

DialogIsiJam.propTypes = {
  kelas: PropTypes.string.isRequired, hari: PropTypes.object.isRequired, jam: PropTypes.object.isRequired,
  isi: PropTypes.object, jadwal: PropTypes.array.isRequired, offering: PropTypes.array.isRequired,
  guruMapel: PropTypes.array.isRequired, onTutup: PropTypes.func.isRequired,
};

export default DialogIsiJam;
