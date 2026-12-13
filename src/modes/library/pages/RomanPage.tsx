import { Link } from 'react-router-dom';
import { ImageGallery } from '@/components/object/ImageGallery';
import { roman } from '@/data/roman';
import { routes } from '@/lib/routes';
import { Page } from '@/modes/learn/components/common';
import { ListHead } from '../components/common';

export default function RomanPage() {
  return (
    <Page wide>
      <ListHead title="Roman’s first images" lede="NASA released these six infrared views and one coronagraph video on 7 December 2026. The colours represent infrared wavelengths. Open any view for a closer look and its credits." />
      <div className="roman-grid">
        <ImageGallery images={roman} caption={(img, index) => {
          const { target } = roman[index];
          const label = target === 'con:Sgr' ? 'Show Sagittarius' : target === 'con:Hor' ? 'Show Horologium' : 'Show in sky';
          return <>
            <strong className="obj-thumb-title">{img.title}</strong>
            <span className="dim">{img.kindNote}</span>
            <Link to={routes.sky(target)} aria-label={label + ' · ' + img.title}>{label} →</Link>
          </>;
        }} />
      </div>
    </Page>
  );
}
