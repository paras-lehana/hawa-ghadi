/**
 * "Is this your area?": a still map centred on the chosen place, said in words, with the
 * basemap's credit. The adapter is mocked; it has its own tests against real Leaflet.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlacePreview } from '../../components/map/PlacePreview';
import { createMapView } from '../../lib/map/leaflet-adapter';

vi.mock('../../lib/map/leaflet-adapter', () => ({ createMapView: vi.fn() }));

const DWARKA = { name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.59, lon: 77.05 };

describe('PlacePreview', () => {
  it('shows a still map of the chosen place, the question and the credit', async () => {
    const view = { show: vi.fn(), reset: vi.fn(), destroy: vi.fn() };
    vi.mocked(createMapView).mockReset().mockReturnValue(view);
    render(<PlacePreview place={DWARKA} />);
    expect(screen.getByText('Is this your area?')).toBeInTheDocument();
    const map = await screen.findByRole('img', {
      name: 'Map around Dwarka. The dot is the place you chose.',
    });
    expect(createMapView).toHaveBeenCalledWith(map, { interactive: false, reducedMotion: false });
    expect(view.show).toHaveBeenCalledWith({
      home: { lat: 28.59, lon: 77.05 },
      cells: [],
      stepDeg: 0,
      heatmap: false,
    });
    const credit = screen.getByRole('link', { name: 'OpenStreetMap' });
    expect(credit).toHaveAttribute('href', 'https://www.openstreetmap.org/copyright');
    expect(credit.closest('p')).toHaveTextContent('© OpenStreetMap contributors');
  });
});
