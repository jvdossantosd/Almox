import React from 'react';
import {
  Package,
  ArrowDown,
  ArrowUp,
  ArrowRight,
  ArrowLeft,
  Plus,
  Minus,
  MagnifyingGlass,
  Warning,
  WarningCircle,
  WarningOctagon,
  Check,
  CheckCircle,
  ShoppingCart,
  Tray,
  Archive,
  FileText,
  FileXls,
  Printer,
  DotsThree,
  DotsThreeVertical,
  CaretDown,
  CaretUp,
  CaretLeft,
  CaretRight,
  Clock,
  Calendar,
  Faders,
  Gear,
  ArrowsCounterClockwise,
  User,
  Users,
  X,
  Sun,
  Moon,
  Barcode,
  Tag,
  ArrowsDownUp,
  PencilSimple,
  Trash,
  ShareNetwork,
  DownloadSimple,
  UploadSimple,
  ClipboardText,
  Funnel,
  Rows,
  Table as TableIcon,
  Eye,
  ListNumbers,
  IconProps as PhosphorIconProps,
} from '@phosphor-icons/react';

export const iconMap = {
  package: Package,
  'arrow-down': ArrowDown,
  'arrow-up': ArrowUp,
  'arrow-right': ArrowRight,
  'arrow-left': ArrowLeft,
  arrowDown: ArrowDown,
  arrowUp: ArrowUp,
  arrowRight: ArrowRight,
  arrowLeft: ArrowLeft,
  plus: Plus,
  minus: Minus,
  search: MagnifyingGlass,
  magnifyingGlass: MagnifyingGlass,
  warning: Warning,
  alert: Warning,
  'warning-circle': WarningCircle,
  'warning-octagon': WarningOctagon,
  check: Check,
  'check-circle': CheckCircle,
  cart: ShoppingCart,
  tray: Tray,
  stack: Tray,
  archive: Archive,
  file: FileText,
  fileText: FileText,
  excel: FileXls,
  print: Printer,
  printer: Printer,
  dots: DotsThree,
  'dots-vertical': DotsThreeVertical,
  'caret-down': CaretDown,
  'caret-up': CaretUp,
  'caret-left': CaretLeft,
  'caret-right': CaretRight,
  clock: Clock,
  calendar: Calendar,
  sliders: Faders,
  gear: Gear,
  undo: ArrowsCounterClockwise,
  user: User,
  users: Users,
  close: X,
  x: X,
  sun: Sun,
  moon: Moon,
  barcode: Barcode,
  tag: Tag,
  sort: ArrowsDownUp,
  edit: PencilSimple,
  trash: Trash,
  share: ShareNetwork,
  download: DownloadSimple,
  upload: UploadSimple,
  clipboard: ClipboardText,
  filter: Funnel,
  rows: Rows,
  table: TableIcon,
  eye: Eye,
  numbers: ListNumbers,
} as const;

export type IconName = keyof typeof iconMap;

export interface IconProps extends Omit<PhosphorIconProps, 'size'> {
  name: IconName;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | number;
  className?: string;
}

const sizeMap = {
  xs: 12,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
};

export const Icon: React.FC<IconProps> = ({
  name,
  size = 'md',
  weight = 'bold',
  className = '',
  ...rest
}) => {
  const Component = iconMap[name] || Package;
  const pixelSize = typeof size === 'number' ? size : sizeMap[size] || 20;

  return (
    <Component
      size={pixelSize}
      weight={weight}
      className={`inline-block flex-shrink-0 ${className}`}
      {...rest}
    />
  );
};
