// "Belum ada jadwal" untuk portal yang hanya melihat: tanpa membaca sumber penyiapan admin.
import { susunPanduan } from './susunPanduan.jsx';

const PanduanJadwalBaca = () => susunPanduan(undefined, true);

export default PanduanJadwalBaca;
