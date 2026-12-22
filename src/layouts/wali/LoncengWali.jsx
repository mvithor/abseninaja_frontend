// Lonceng dan panel notifikasi di bilah atas portal orang tua. Daftarnya baru diminta saat panel dibuka.
import { useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Badge, IconButton, Popover, useMediaQuery } from '@mui/material';
import { IconArrowRight, IconBell, IconCheck } from '@tabler/icons-react';
import { useSesiMobile } from 'src/components/wali-mobile/sesiMobile';
import { useNotifikasi, useNotifSummary, useTandaiNotif } from 'src/components/wali-mobile/useMobileWali';
import { VARIABEL } from 'src/apps/kepala-sekolah/desain/variabel';
import { URL_WALI } from 'src/apps/wali/navWali';
import BarisNotif from 'src/apps/wali/dasbor/BarisNotif';
import { MEDIA } from 'src/theme/admin/token';
import 'src/apps/wali/dasbor/beranda.css';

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
  else if (!daftar.length) {
    isi = (
      <div className="kosong">
        <span className="ki"><IconCheck size={22} stroke={1.8} aria-hidden="true" /></span>
        <b>{tab === 'baru' ? 'Tidak ada yang belum dibaca' : 'Belum ada notifikasi'}</b>
      </div>
    );
  } else {
    isi = (
      <ul>
        {daftar.map((n) => (
          <BarisNotif key={n.id} n={n} sekarang={Date.now()} timeZone={timeZone} onBaca={(id) => tandai.satu?.mutate(id)} onBuka={onTutup} />
        ))}
      </ul>
    );
  }
  return (
    <>
      <div className="nop-h">
        <h2 id="judul-notif">Notifikasi</h2>
        <button type="button" className="bt" disabled={!belumDibaca || tandai.semua?.isPending} onClick={() => tandai.semua?.mutate()}>
          <IconCheck size={14} stroke={2} aria-hidden="true" />Tandai semua dibaca
        </button>
      </div>
      <div className="nop-t" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'semua'} onClick={() => setTab('semua')}>Semua</button>
        <button type="button" role="tab" aria-selected={tab === 'baru'} onClick={() => setTab('baru')}>{`Belum dibaca ${belumDibaca}`}</button>
      </div>
      <div className="nop-l">{isi}</div>
      <div className="nop-f">
        <Link className="lnk" to={`${URL_WALI}/notifikasi`} onClick={onTutup}>
          Lihat semua notifikasi<IconArrowRight size={16} stroke={1.8} aria-hidden="true" />
        </Link>
      </div>
    </>
  );
};
PanelNotif.propTypes = { belumDibaca: PropTypes.number.isRequired, onTutup: PropTypes.func.isRequired };

const LEMBAR = {
  position: 'fixed', top: 'auto !important', left: '0 !important', right: 0, bottom: 0, width: '100%', maxWidth: '100% !important',
  m: 0, borderRadius: '12px 12px 0 0', borderWidth: '1px 0 0', pb: 'env(safe-area-inset-bottom)',
};

const LoncengWali = () => {
  const [jangkar, setJangkar] = useState(null);
  const ponsel = useMediaQuery(MEDIA.ponsel);
  const belumDibaca = useNotifSummary().data?.data?.semua?.unread || 0;
  const tutup = () => setJangkar(null);
  return (
    <>
      <IconButton
        color="inherit"
        aria-label={belumDibaca ? `Notifikasi, ${belumDibaca} belum dibaca` : 'Notifikasi'}
        aria-haspopup="dialog"
        aria-expanded={Boolean(jangkar)}
        onClick={(e) => setJangkar(e.currentTarget)}
        sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: '12px' }}
      >
        <Badge color="primary" badgeContent={belumDibaca} max={99} overlap="circular">
          <IconBell size={20} stroke={1.6} aria-hidden="true" />
        </Badge>
      </IconButton>
      <Popover
        open={Boolean(jangkar)}
        anchorEl={jangkar}
        onClose={tutup}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        slotProps={{
          backdrop: { invisible: !ponsel },
          paper: {
            className: 'bw',
            role: 'dialog',
            'aria-labelledby': 'judul-notif',
            sx: (t) => ({
              ...VARIABEL, width: 400, maxWidth: 'calc(100vw - 24px)', overflow: 'hidden', border: `1px solid ${t.palette.divider}`,
              borderRadius: '12px', ...(ponsel && LEMBAR),
            }),
          },
        }}
      >
        {jangkar && <PanelNotif belumDibaca={belumDibaca} onTutup={tutup} />}
      </Popover>
    </>
  );
};

export default LoncengWali;
