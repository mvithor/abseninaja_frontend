// Isi panel lonceng satu kotak masuk: tab, daftar (memuat, galat, kosong), membuka butir, dan tandai dibaca. Hasilnya prop
// untuk PanelLonceng. Dipakai lonceng pegawai dan lonceng admin sekolah.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KosongLonceng } from 'src/components/ui/lonceng/PanelLonceng';
import BarisLonceng from 'src/components/ui/lonceng/BarisLonceng';
import useSisaJeda from 'src/apps/guru-sekolah/arsip/useSisaJeda';
import { waktuRingkas } from 'src/apps/wali/dasbor/dataBeranda';
import { useSchoolTimezone } from 'src/hooks/useSchoolTimezone';
import { uraiGalatNotifikasi } from './kotakMasuk';

/**
 * `hook`: hasil buatHookNotifikasi. `tautan(butir)`: alamat tujuan atau null. `ikonButir(butir)`: komponen ikon.
 * `keadaan(butir)`: teks keadaan di baris, atau null.
 */
export default function usePanelKotakMasuk({ hook, akar, belumDibaca, onTutup, tautan, ikonButir, keadaan }) {
  const [tab, setTab] = useState('semua');
  const navigate = useNavigate();
  const timezone = useSchoolTimezone();
  const kueri = hook.usePanelNotifikasi({ belumSaja: tab === 'baru' });
  const { satu, semua, tandai } = hook.useTandaiNotifikasi();
  const galat = kueri.isError ? uraiGalatNotifikasi(kueri.error) : null;
  const sisaJeda = useSisaJeda(galat?.detik, kueri.errorUpdatedAt);
  const daftar = kueri.data?.butir ?? [];

  // Tanpa halaman tujuan: hanya ditandai dibaca, tidak berpindah.
  const buka = (butir) => {
    if (!butir.read_at) tandai(butir.id);
    const tujuan = tautan(butir);
    if (!tujuan) return;
    onTutup();
    navigate(tujuan);
  };

  let isi;
  if (galat && !kueri.data) {
    isi = (
      <>
        <p className="catatan" role="status">{galat.detik ? galat.pesan.replace(/\d+ detik/, `${sisaJeda} detik`) : galat.pesan}</p>
        {galat.bisaCobaLagi && (
          <button type="button" className="nop-ulang" disabled={sisaJeda > 0} onClick={() => kueri.refetch()}>Coba lagi</button>
        )}
      </>
    );
  } else if (kueri.isPending) isi = <p className="catatan">Memuat notifikasi.</p>;
  else if (!daftar.length) isi = <KosongLonceng belumSaja={tab === 'baru'} />;
  else {
    isi = (
      <ul>
        {daftar.map((butir) => {
          const Ikon = ikonButir(butir);
          return (
            <li key={butir.id}>
              <BarisLonceng
                ikon={<Ikon size={18} stroke={1.6} />}
                judul={butir.title}
                ket={butir.short}
                keadaan={keadaan?.(butir)}
                waktu={waktuRingkas(butir.created_at, Date.now(), timezone)}
                baru={!butir.read_at}
                onClick={() => buka(butir)}
              />
            </li>
          );
        })}
      </ul>
    );
  }

  return {
    tab,
    onTab: setTab,
    belumDibaca,
    onTandaiSemua: () => semua.mutate(),
    sibuk: semua.isPending,
    gagalTandai: Boolean(satu.isError || semua.isError),
    urlSemua: `${akar}/notifikasi`,
    onTutup,
    children: isi,
  };
}
