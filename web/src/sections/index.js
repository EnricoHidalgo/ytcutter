import { Download as DownloadIcon, Sparkles, Images as ImagesIcon } from 'lucide-react';
import Download from './Download.jsx';
import Animate from './Animate.jsx';
import Images from './Images.jsx';

// Cada seção tem sua cor (definida no CSS por data-section).
export const SECTIONS = [
  { id: 'download', title: 'Baixar', short: 'Vídeo ou áudio do YouTube', icon: DownloadIcon, Component: Download },
  { id: 'animate', title: 'GIF e JPEG XL', short: 'Transformar vídeo em animação', icon: Sparkles, Component: Animate },
  { id: 'images', title: 'Imagens → JPEG XL', short: 'Converter fotos e GIFs', icon: ImagesIcon, Component: Images },
];
