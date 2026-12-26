import { Link } from 'react-router-dom';
import type { useSearch } from '../../hooks/useSearch';

const categories = [
  ['produce', 'Produce'], ['vegetables', 'Vegetables'], ['fruits', 'Fruits'],
  ['dairy', 'Dairy'], ['livestock', 'Livestock'], ['seeds', 'Seeds'],
  ['equipment', 'Tools & equipment'], ['services', 'Services'], ['other', 'Other'],
];

export default function FilterBar({ filters, text, hasDistance, update, reset }: ReturnType<typeof useSearch>) {
  const value = (key: string) => filters.get(key) ?? '';
  const field = 'min-w-0 w-full rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm text-gray-800';
  return (
    <section aria-label="Listing filters" className="sticky top-16 sm:top-20 z-30 bg-white shadow-sm border-b border-gray-200">
      <div className="container-primary py-3 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 items-center gap-2">
        <input type="search" aria-label="Search listings" placeholder="Search listings or villages" value={text}
          onChange={e => update('q', e.target.value)} maxLength={100} className={field + ' col-span-2'} />
        <select aria-label="Category" className={field} value={value('category')} onChange={e => update('category', e.target.value)}>
          <option value="">All categories</option>
          {categories.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
        <select aria-label="Distance" disabled={!hasDistance} className={field} value={value('distance')} onChange={e => update('distance', e.target.value)}>
          <option value="">Any distance</option>
          {[2, 5, 10].map(km => <option key={km} value={km}>Within {km} km</option>)}
        </select>
        <input type="number" aria-label="Minimum price" className={field} placeholder="Min ₹" min="0" step="any"
          value={value('price_min')} onChange={e => update('price_min', e.target.value)} />
        <input type="number" aria-label="Maximum price" className={field} placeholder="Max ₹" min="0" step="any"
          value={value('price_max')} onChange={e => update('price_max', e.target.value)} />
        <select aria-label="Sort listings" className={field + ' col-span-2 lg:col-span-1'} value={value('sort')} onChange={e => update('sort', e.target.value)}>
          <option value="">Most recent</option>
          <option value="nearest" disabled={!hasDistance}>Nearest first</option>
          <option value="price_asc">Price low to high</option>
          <option value="price_desc">Price high to low</option>
        </select>
        <div className="col-span-2 sm:col-span-4 lg:col-span-7 flex items-center gap-2 flex-wrap">
          <div role="group" aria-label="Listing type" className="flex rounded-lg bg-gray-100 p-1">
            {['', 'sell', 'buy'].map((type, index) => (
              <button type="button" key={type} aria-pressed={value('type') === type} onClick={() => update('type', type)}
                className={'px-3 py-1 rounded-md text-xs font-medium ' + (value('type') === type ? 'bg-primary text-white' : 'text-gray-700')}>
                {['All', 'Selling', 'Buying'][index]}
              </button>
            ))}
          </div>
          {!hasDistance && <Link to="/profile/edit" className="text-xs text-primary underline">Set location for distance</Link>}
          <button type="button" onClick={reset} className="ml-auto text-xs font-semibold text-primary">Reset filters</button>
        </div>
      </div>
    </section>
  );
}
