import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Box, ButtonBase } from '@mui/material';
import { IconUsers, IconX } from '@tabler/icons-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axiosInstance from 'src/utils/axiosInstance';
import { jagaMutasiSesi, rekamSesi } from 'src/utils/cacheSesi';
import { BK_API } from 'src/components/pemetaan-siswa/pemetaanConfig';
import { isKonflik, pesanGalat } from 'src/components/perangkat-ajar/perangkatAjarConfig';
import Dropdown from '../../admin-sekolah/dasbor/umum/Dropdown';
import { Galat } from '../../admin-sekolah/dasbor/umum/Isian';
import { TombolKecil } from '../tampilan/potonganBk';
import { FONT_ISI, KASAR_BK, PONSEL_BK, RADIUS, useToken } from '../tampilan/tokenBk';
import DialogTim from './DialogTim';
import { Isian, Petunjuk } from './IsianTim';
import { jumlahMurid, namaPendek } from './timUtil';

const fetchKelas = async () => {
  const res = await axiosInstance.get(`${BK_API}/referensi/kelas`);
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

const fetchKandidat = async () => {
  const res = await axiosInstance.get(`${BK_API}/tim/kandidat`);
  return Array.isArray(res.data?.data) ? res.data.data : [];
};

/** Galat daftar pilihan di dalam isiannya sendiri, dengan "Coba lagi". */
const GalatDaftar = ({ teks, onCobaLagi }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
    <Galat>{teks}</Galat>
    <TombolKecil onClick={onCobaLagi} sx={{ mt: '6px' }}>Coba lagi</TombolKecil>
  </Box>
);

GalatDaftar.propTypes = { teks: PropTypes.string.isRequired, onCobaLagi: PropTypes.func.isRequired };

// Mode tambah (anggota = null): pilih pegawai + kelas. Mode atur (anggota terisi): ubah kelas saja.
// Satu kelas hanya dipegang satu BK aktif; kelas milik BK lain tidak ditawarkan.
const TimBkFormDialog = ({ anggota, onClose, onSuccess }) => {
  const t = useToken();
  const queryClient = useQueryClient();
  const isTambah = !anggota;
  const [pegawaiId, setPegawaiId] = useState(null);
  const [kelasIds, setKelasIds] = useState(() => (anggota?.kelas || []).map((k) => k.id));
  const [galatPegawai, setGalatPegawai] = useState('');
  const [error, setError] = useState('');

  const qKelas = useQuery({ queryKey: ['bk-referensi-kelas'], queryFn: fetchKelas });
  const qKandidat = useQuery({ queryKey: ['bk-tim-kandidat'], queryFn: fetchKandidat, enabled: isTambah });
  const kelasOptions = qKelas.data || [];
  const kandidat = qKandidat.data || [];

  const dipegangLain = (kelas) => kelas.bk && kelas.bk.id !== anggota?.id;
  const terpilih = kelasOptions.filter((k) => kelasIds.includes(k.id));
  const tersedia = kelasOptions.filter((k) => !kelasIds.includes(k.id) && !dipegangLain(k));
  const jumlahLain = kelasOptions.filter(dipegangLain).length;
  const pegawai = kandidat.find((p) => p.id === pegawaiId);

  // Kelompok "Kelas X/XI/XII" sebagai judul di daftar pilihan.
  const opsiKelas = tersedia.flatMap((k, i) => {
    const tingkat = k.tingkat || '-';
    const butir = { nilai: String(k.id), teks: k.nama, kecil: `${k.jumlah_siswa || 0} murid` };
    if (i > 0 && (tersedia[i - 1].tingkat || '-') === tingkat) return [butir];
    return [{ nilai: `tingkat-${tingkat}`, teks: `Kelas ${tingkat}`, jenis: 'judul' }, butir];
  });

  // Menahan kiriman kedua selama yang pertama masih menunggu; tombol nonaktif baru berlaku sesudah render.
  const sedangKirim = useRef(false);

  const mutation = useMutation(jagaMutasiSesi({
    mutationFn: async () => {
      const konfig = { sesiMasihSama: rekamSesi() };
      const res = isTambah
        ? await axiosInstance.post(`${BK_API}/tim`, { pegawai_id: pegawaiId, kelas_ids: kelasIds }, konfig)
        : await axiosInstance.patch(`${BK_API}/tim/${anggota.id}`, { kelas_ids: kelasIds }, konfig);
      return res.data;
    },
    onSuccess: () => {
      ['bk-tim', 'bk-referensi-kelas', 'bk-tim-kandidat', 'bk-konteks', 'bk-pemetaan-ringkasan', 'bk-pemetaan-siswa'].forEach((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      );
      const nama = namaPendek(isTambah ? pegawai?.nama : anggota.pegawai?.nama);
      onSuccess(isTambah
        ? { judul: 'Anggota ditambahkan', teks: `${nama} kini punya akses portal Guru BK${kelasIds.length ? ` dan memegang ${kelasIds.length} kelas` : ''}.` }
        : { judul: 'Kelas diperbarui', teks: `${nama} memegang ${kelasIds.length} kelas (${jumlahMurid(terpilih)} murid).` });
    },
    onError: (err) => {
      // 409 kelas bentrok: pemegang kelas mungkin baru berubah; segarkan daftar pilihan kelas.
      if (isKonflik(err)) ['bk-tim', 'bk-referensi-kelas'].forEach((key) => queryClient.invalidateQueries({ queryKey: [key] }));
      setError(pesanGalat(err, 'Terjadi kesalahan saat menyimpan'));
    },
    onSettled: (_data, err) => {
      if (err) sedangKirim.current = false;
    },
  }));

  const handleSimpan = () => {
    if (isTambah && !pegawaiId) {
      setGalatPegawai('Pilih pegawai yang akan ditambahkan.');
      return;
    }
    if (sedangKirim.current) return;
    sedangKirim.current = true;
    setError('');
    mutation.mutate();
  };

  const handleClose = () => {
    if (!mutation.isPending) onClose();
  };

  const gayaKosong = { color: t.t5 };

  return (
    <DialogTim
      judul={isTambah ? 'Tambah Anggota Tim BK' : 'Atur Kelas Tanggung Jawab'}
      keterangan={isTambah ? 'Pilih pegawai dan kelas yang akan dipegang.' : anggota.pegawai?.nama}
      labelUtama={mutation.isPending ? 'Menyimpan...' : 'Simpan'}
      onUtama={handleSimpan}
      onClose={handleClose}
      sibuk={mutation.isPending}
    >
      {isTambah && (
        <Isian label="Pegawai">
          <Dropdown
            abaikanPilihUlang
            id="tm-pegawai"
            label="Pegawai"
            teks={pegawai?.nama || (qKandidat.isLoading ? 'Memuat pegawai...' : 'Cari nama atau NIP pegawai')}
            cari
            teksCari="Cari nama atau NIP pegawai"
            fokusAwal
            galat={Boolean(galatPegawai)}
            nonaktif={qKandidat.isLoading}
            sxTombol={pegawai ? undefined : gayaKosong}
            opsi={kandidat.map((p) => ({
              nilai: String(p.id),
              teks: p.nama,
              sub: p.nip || p.email || undefined,
              q: `${p.nama} ${p.nip || ''} ${p.email || ''}`,
              dipilih: p.id === pegawaiId,
            }))}
            onPilih={(v) => {
              setPegawaiId(Number(v));
              setGalatPegawai('');
            }}
          />
          <Petunjuk>
            {qKandidat.isSuccess && kandidat.length === 0
              ? 'Semua pegawai sudah terdaftar di Tim BK.'
              : 'Pegawai yang ditambahkan mendapat akses portal Guru BK.'}
          </Petunjuk>
          <Galat>{galatPegawai}</Galat>
          {qKandidat.isError && !qKandidat.data && <GalatDaftar teks="Daftar pegawai belum bisa dimuat." onCobaLagi={() => qKandidat.refetch()} />}
        </Isian>
      )}

      <Isian label="Kelas tanggung jawab" tambahan={isTambah ? 'opsional' : undefined}>
        <Dropdown
          id="tm-kelas-baru"
          label="Kelas tanggung jawab"
          teks={qKelas.isLoading ? 'Memuat kelas...' : terpilih.length ? 'Tambah kelas lain' : 'Pilih kelas'}
          fokusAwal={!isTambah}
          nonaktif={qKelas.isLoading}
          sxTombol={gayaKosong}
          opsi={opsiKelas}
          onPilih={(v) => setKelasIds((ids) => [...ids, Number(v)])}
        />
        {qKelas.isError && !qKelas.data && <GalatDaftar teks="Daftar kelas belum bisa dimuat." onCobaLagi={() => qKelas.refetch()} />}

        {terpilih.length > 0 && (
          <Box component="ul" aria-label="Kelas dipilih" sx={{ listStyle: 'none', m: '12px 0 0', p: 0, display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
            {terpilih.map((k) => (
              <Box component="li" key={k.id} sx={{ display: 'inline-flex', alignItems: 'center', gap: '8px', p: '4px 4px 4px 12px', borderRadius: '8px', bgcolor: t.kabut, [PONSEL_BK]: { pl: '10px' } }}>
                <Box component="span" sx={{ display: 'flex', flexDirection: 'column', gap: '1px' }}>
                  <Box component="b" sx={{ font: `600 13px/1.4 ${FONT_ISI}` }}>{k.nama}</Box>
                  <Box component="small" sx={{ fontSize: 13, lineHeight: 1.3, color: t.t5 }}>
                    {dipegangLain(k) ? `dipegang ${namaPendek(k.bk.nama)}` : `${k.jumlah_siswa || 0} murid`}
                  </Box>
                </Box>
                <ButtonBase
                  aria-label={`Lepas ${k.nama}`}
                  onClick={() => setKelasIds((ids) => ids.filter((id) => id !== k.id))}
                  sx={{ width: 32, height: 32, borderRadius: '6px', color: t.t7, '&:hover': { bgcolor: t.kertas }, [KASAR_BK]: { width: 40, height: 40 } }}
                >
                  <IconX size={16} stroke={2} aria-hidden="true" />
                </ButtonBase>
              </Box>
            ))}
          </Box>
        )}

        <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: '8px', mt: '12px', p: '12px 16px', borderRadius: `${RADIUS}px`, bgcolor: t.m50, color: t.m800, fontSize: 15, lineHeight: 1.6, '& svg': { flex: '0 0 16px' } }}>
          <IconUsers size={16} stroke={1.8} aria-hidden="true" />
          {kelasIds.length ? (
            <span>
              <b>{kelasIds.length} kelas</b> · <b>{jumlahMurid(terpilih)} murid</b> binaan
            </span>
          ) : (
            <span>Belum ada kelas dipilih. Bisa diatur nanti lewat tombol Atur kelas.</span>
          )}
        </Box>
        <Petunjuk>
          Kelas yang sudah dipegang BK lain tidak tampil ({jumlahLain} kelas). Lepaskan dari BK tersebut terlebih dulu.
        </Petunjuk>
      </Isian>

      <Galat>{error}</Galat>
    </DialogTim>
  );
};

TimBkFormDialog.propTypes = {
  anggota: PropTypes.object,
  onClose: PropTypes.func.isRequired,
  onSuccess: PropTypes.func.isRequired,
};

export default TimBkFormDialog;
