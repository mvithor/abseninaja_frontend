// Lonceng portal orang tua: tombol dan panel bersama, datanya dari rute orang tua. Daftar baru diminta saat panel dibuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import Lonceng from 'src/components/ui/lonceng/Lonceng';
import PanelLonceng, { KosongLonceng } from 'src/components/ui/lonceng/PanelLonceng';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNotifikasi, useNotifSummary, useTandaiNotif } from 'src/components/wali-mobile/useMobileWali';
import { URL_WALI } from 'src/apps/wali/navWali';
import BarisNotif from 'src/apps/wali/dasbor/BarisNotif';

const PanelNotif = ({ belumDibaca, onTutup }) => {
  const [tab, setTab] = useState('semua');
  const { status, timeZone } = useSesiMobile();
  const q = useNotifikasi({ tab: 'ALL', unread: tab === 'baru' });
  const tandai = useTandaiNotif();
  const daftar = q.data?.pages?.[0] || [];
  let isi;
  // Selama sesi pemantauan belum aktif kuerinya nonaktif dan tetap "pending", jadi keadaan sesi diperiksa lebih dulu.
  if (status === 'menyiapkan') isi = <p className="catatan" role="status">Menyiapkan pemantauan anak.</p>;
  else if (status !== 'aktif') {
    isi = <p className="catatan" role="status">Pemantauan anak belum aktif. Buka halaman Notifikasi untuk mengaktifkannya.</p>;
  } else if (q.isPending) isi = <p className="catatan">Memuat notifikasi.</p>;
  else if (q.isError && !q.data) isi = <p className="catatan" role="status">Notifikasi belum bisa dimuat.</p>;
  else if (!daftar.length) isi = <KosongLonceng belumSaja={tab === 'baru'} />;
  else {
    isi = (
      <ul>
        {daftar.map((n) => (
          <BarisNotif key={n.id} n={n} sekarang={Date.now()} timeZone={timeZone} onBaca={(id) => tandai.satu?.mutate(id)} onBuka={onTutup} tebal={1.6} />
        ))}
      </ul>
    );
  }
  return (
    <PanelLonceng
      tab={tab}
      onTab={setTab}
      belumDibaca={belumDibaca}
      onTandaiSemua={() => tandai.semua?.mutate()}
      sibuk={tandai.semua?.isPending}
      gagalTandai={Boolean(tandai.satu?.isError || tandai.semua?.isError)}
      urlSemua={`${URL_WALI}/notifikasi`}
      onTutup={onTutup}
    >
      {isi}
    </PanelLonceng>
  );
};
PanelNotif.propTypes = { belumDibaca: PropTypes.number.isRequired, onTutup: PropTypes.func.isRequired };

const LoncengWali = () => {
  const belumDibaca = useNotifSummary().data?.data?.semua?.unread || 0;
  return (
    <Lonceng jumlah={belumDibaca}>
      {(tutup) => <PanelNotif belumDibaca={belumDibaca} onTutup={tutup} />}
    </Lonceng>
  );
};

export default LoncengWali;
