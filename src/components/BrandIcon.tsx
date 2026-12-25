import { Image } from 'react-native';

const nandiIcon = require('../../assets/nandi-brand-icon.png');

export function BrandIcon({ size }: { size: number }) {
  return <Image source={nandiIcon} accessible={false} resizeMode="contain" fadeDuration={0} style={{ width: size, height: size }}/>;
}
