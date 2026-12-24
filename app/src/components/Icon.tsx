import ArrowUp from 'lucide-react-native/icons/arrow-up';
import Calendar from 'lucide-react-native/icons/calendar';
import Check from 'lucide-react-native/icons/check';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleAlert from 'lucide-react-native/icons/circle-alert';
import Clock from 'lucide-react-native/icons/clock';
import Eye from 'lucide-react-native/icons/eye';
import EyeOff from 'lucide-react-native/icons/eye-off';
import Globe from 'lucide-react-native/icons/globe';
import ImageOff from 'lucide-react-native/icons/image-off';
import ImagePlus from 'lucide-react-native/icons/image-plus';
import Images from 'lucide-react-native/icons/images';
import ListFilter from 'lucide-react-native/icons/list-filter';
import Lock from 'lucide-react-native/icons/lock';
import Luggage from 'lucide-react-native/icons/luggage';
import MapPin from 'lucide-react-native/icons/map-pin';
import MapPinOff from 'lucide-react-native/icons/map-pin-off';
import Pause from 'lucide-react-native/icons/pause';
import Play from 'lucide-react-native/icons/play';
import Plus from 'lucide-react-native/icons/plus';
import Search from 'lucide-react-native/icons/search';
import Smartphone from 'lucide-react-native/icons/smartphone';
import User from 'lucide-react-native/icons/user';
import WifiOff from 'lucide-react-native/icons/wifi-off';
import X from 'lucide-react-native/icons/x';
import { colors } from '../theme/theme';

// Imported one by one, so the app does not contain all of the Lucide icons.
const icons = {
  alert: CircleAlert,
  back: ChevronLeft,
  calendar: Calendar,
  close: X,
  eye: Eye,
  eyeOff: EyeOff,
  filter: ListFilter,
  forward: ChevronRight,
  globe: Globe,
  imageOff: ImageOff,
  images: Images,
  lock: Lock,
  new: ImagePlus,
  noInternet: WifiOff,
  phone: Smartphone,
  pin: MapPin,
  pause: Pause,
  play: Play,
  plus: Plus,
  search: Search,
  tick: Check,
  trip: Luggage,
  unplaced: MapPinOff,
  upload: ArrowUp,
  user: User,
  waiting: Clock,
};

export type IconName = keyof typeof icons;

/** Only a picture. The button or row around it has the label for screen readers. */
export function Icon({ name, size = 20, color = 'textPrimary', stroke = 2 }: { name: IconName; size?: number; color?: keyof typeof colors; stroke?: number }) {
  const Glyph = icons[name];
  return <Glyph size={size} color={colors[color]} strokeWidth={stroke} />;
}
