// Hapus mata pelajaran (rancangan "hmapel"): dipilih per kelas. Server tidak memberi tahu lebih dulu kelas mana yang
// sudah punya riwayat; penolakannya ditampilkan per kelas.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Ikon from '../../../components/ui/Ikon.jsx';
import { KeadaanGagal, KeadaanMuat } from '../../../components/ui/Keadaan.jsx';
import { useKonfigSemester } from '../../../portals/konteksLayar.js';
import { useToast } from '../dasbor/umum/konteksToast.js';
import { DialogJadwal, GalatDialog, Info, KakiDialog, Subjek, TombolBatal } from './Bagian.jsx';
import { jamOffering } from './susun.js';
import { lepasKelas, rincianMapel } from './tulisMapel.js';
import useSusunan, { segarkanSusunan } from './useSusunan.js';

const DialogHapusMapel = ({ mapel, onTutup }) => {
  const queryClient = useQueryClient();
  const konfig = useKonfigSemester();
  const toast = useToast();
  const d = useSusunan(['jadwal']);
  const rincian = useQuery(rincianMapel(mapel.id));
  const [pilih, setPilih] = useState(() => new Set());
  const [galat, setGalat] = useState('');
  const kelas = Array.isArray(rincian.data) ? rincian.data : [];
  const terpilih = kelas.filter((k) => pilih.has(k.id));

  const hapus = useMutation({
    mutationFn: () => lepasKelas(mapel.id, terpilih, konfig),
    onMutate: () => setGalat(''),
    onSuccess: ({ terhapus, gagal }) => {
      segarkanSusunan(queryClient);
      setPilih(new Set());
      if (terhapus) toast({ judul: 'Mata pelajaran dihapus', teks: `${mapel.nama_mapel} dihapus dari ${terhapus} kelas.` });
      if (gagal.length) setGalat(gagal.join(' '));
      else onTutup();
    },
  });

  const ubah = (id) => setPilih((lama) => {
    const baru = new Set(lama);
    if (!baru.delete(id)) baru.add(id);
    return baru;
  });

  let isi;
  if (rincian.isError) isi = <KeadaanGagal judul="Daftar kelas belum dapat dimuat" onUlang={rincian.refetch} />;
  else if (!rincian.data) isi = <KeadaanMuat teks="Memuat daftar kelas" />;
  else if (!kelas.length) isi = <p className="js-pt">Mata pelajaran ini tidak diajarkan di kelas mana pun, jadi tidak ada yang bisa dihapus.</p>;
  else {
    isi = (
      <>
        <div className="js-f">
          <span className="js-h">Pilih kelas</span>
          <div className="js-ls" role="group" aria-label="Kelas">
            {kelas.map((k) => {
              const on = pilih.has(k.id);
              const n = d.jadwal.data ? jamOffering(d.jadwal.data, k.kode_offering) : null;
              return (
                <button type="button" key={k.id} className="js-o kotak" role="checkbox" aria-checked={on} onClick={() => ubah(k.id)}>
                  <i aria-hidden="true">{on && <Ikon nama="check" s={14} w={2.6} />}</i>
                  <span><b>{`Kelas ${k.nama_kelas}`}</b><small>{k.guru?.length ? k.guru.join(', ') : 'Belum ada guru'}</small></span>
                  <em>{n === null ? '' : (n ? `${n} jam di jadwal` : 'Belum dijadwalkan')}</em>
                </button>
              );
            })}
          </div>
        </div>
        {terpilih.length > 0 && (
          <Info jenis="salah">
            Guru dilepas dan jam di jadwalnya ikut dihapus untuk kelas yang dipilih. Tindakan ini tidak bisa dibatalkan.
          </Info>
        )}
        <p className="js-pt">Kelas yang sudah punya absensi, nilai, tugas, atau perangkat ajar tidak bisa dihapus.</p>
      </>
    );
  }

  return (
    <DialogJadwal
      onTutup={onTutup}
      sibuk={hapus.isPending}
      judul="Hapus mata pelajaran"
      sub="Dihapus per kelas yang mempelajarinya"
      kaki={kelas.length ? (
        <KakiDialog
          keterangan={`${terpilih.length} kelas dipilih`}
          onBatal={onTutup}
          onSimpan={() => hapus.mutate()}
          teks="Hapus"
          bahaya
          sibuk={hapus.isPending}
          bisa={terpilih.length > 0}
        />
      ) : <TombolBatal onClick={onTutup} teks="Tutup" />}
    >
      <Subjek judul={mapel.nama_mapel} anak={`Kode ${mapel.kode_mapel}`} />
      {isi}
      <GalatDialog pesan={galat} />
    </DialogJadwal>
  );
};

DialogHapusMapel.propTypes = { mapel: PropTypes.object.isRequired, onTutup: PropTypes.func.isRequired };

export default DialogHapusMapel;
