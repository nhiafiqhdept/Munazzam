import React, { useMemo, useState } from 'react';
import {
  Search,
  Heart,
  FileDown,
  Link2,
  Check,
  Clock,
  Pencil,
  Trash2,
  BookOpen,
} from 'lucide-react';
import { Publication } from '../../types';
import {
  buildReadingArenaUrl,
  formatEditorialDate,
  getPublicationFormatLabel,
  sanitizeSafeUrl,
} from '../../utils/publicationUtils';
import {
  getLikedPublicationIds,
  simplePublicationsService,
} from '../../services/simplePublicationsService';

interface SimpleReadingArenaGridProps {
  publications: Publication[];
  customTypes: string[];
  loading?: boolean;
  isAdmin?: boolean;
  onRead: (pub: Publication) => void;
  onOpenPdf: (pub: Publication) => void;
  onLikeChange: (pubId: string, newCount: number) => void;
  onEdit?: (pub: Publication) => void;
  onDelete?: (pub: Publication) => void;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
}

export const SimpleReadingArenaGrid: React.FC<SimpleReadingArenaGridProps> = ({
  publications,
  customTypes,
  loading = false,
  isAdmin = false,
  onRead,
  onOpenPdf,
  onLikeChange,
  onEdit,
  onDelete,
  emptyActionLabel,
  onEmptyAction,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [copiedId, setCopiedId] = useState('');
  const [likedIds, setLikedIds] = useState<Set<string>>(() => getLikedPublicationIds());

  const availableTypeFilters = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of publications) {
      const label = getPublicationFormatLabel(p);
      map.set(label.toLowerCase(), label);
    }
    for (const ct of customTypes) {
      const clean = ct.trim();
      if (clean) map.set(clean.toLowerCase(), clean);
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [publications, customTypes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return publications.filter((pub) => {
      const typeLabel = getPublicationFormatLabel(pub).toLowerCase();
      if (typeFilter !== 'all' && typeLabel !== typeFilter) return false;
      if (!q) return true;
      const author = (pub.authorDisplayNames || []).join(' ').toLowerCase();
      return (
        pub.title.toLowerCase().includes(q) ||
        (pub.deck || '').toLowerCase().includes(q) ||
        author.includes(q) ||
        typeLabel.includes(q)
      );
    });
  }, [publications, search, typeFilter]);

  const handleCopyLink = (pub: Publication) => {
    const url = buildReadingArenaUrl(pub.orgId, { pub: pub.slug || pub.id });
    navigator.clipboard?.writeText(url).then(() => {
      setCopiedId(pub.id);
      setTimeout(() => setCopiedId((prev) => (prev === pub.id ? '' : prev)), 1800);
    });
  };

  const handleLike = async (pub: Publication) => {
    const wasLiked = likedIds.has(pub.id);
    const nextLiked = !wasLiked;
    const prevCount = Number(pub.appreciationsCount) || 0;
    const optimistic = Math.max(0, prevCount + (nextLiked ? 1 : -1));

    const nextSet = new Set(likedIds);
    if (nextLiked) nextSet.add(pub.id);
    else nextSet.delete(pub.id);
    setLikedIds(nextSet);
    onLikeChange(pub.id, optimistic);

    try {
      const serverCount = await simplePublicationsService.toggleLike(pub, nextLiked);
      onLikeChange(pub.id, serverCount);
    } catch {
      const revertSet = new Set(likedIds);
      setLikedIds(revertSet);
      onLikeChange(pub.id, prevCount);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Search + Writing Type Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, author, or type..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-stone-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-[#0B7A5A]"
          />
        </div>

        <p className="text-xs text-slate-500 shrink-0">
          {filtered.length} {filtered.length === 1 ? 'writing' : 'writings'}
        </p>
      </div>

      {availableTypeFilters.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-stone-200 pb-3">
          <button
            type="button"
            onClick={() => setTypeFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              typeFilter === 'all'
                ? 'bg-[#0B7A5A] text-white'
                : 'text-slate-600 hover:bg-stone-100'
            }`}
          >
            All Types
          </button>
          {availableTypeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setTypeFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                typeFilter === f.key
                  ? 'bg-[#0B7A5A] text-white'
                  : 'text-slate-600 hover:bg-stone-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading published writings...</div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#FAF7F0] border border-stone-200 rounded-2xl px-6 space-y-3">
          <BookOpen className="w-8 h-8 text-stone-400 mx-auto" />
          <p className="font-editorial-display text-2xl text-slate-800">
            {publications.length === 0 ? 'No writings published yet' : 'No matching writings found'}
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {publications.length === 0
              ? 'Publish your first edited article, story, essay, diary, or any writing and it will appear here right away.'
              : 'Try clearing your search or switching the writing type filter.'}
          </p>
          {publications.length === 0 && emptyActionLabel && onEmptyAction && (
            <button
              type="button"
              onClick={onEmptyAction}
              className="mt-2 px-4 py-2 bg-[#0B7A5A] hover:bg-[#096449] text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              {emptyActionLabel}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((pub) => {
            const typeLabel = getPublicationFormatLabel(pub);
            const author = pub.authorDisplayNames?.filter(Boolean).join(', ') || 'Author';
            const safeCover = sanitizeSafeUrl(pub.coverUrl);
            const isLiked = likedIds.has(pub.id);
            const isCopied = copiedId === pub.id;

            return (
              <article
                key={pub.id}
                className="bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#0B7A5A]/60 transition-colors"
              >
                <div className="flex flex-col">
                  {safeCover && (
                    <button
                      type="button"
                      onClick={() => onRead(pub)}
                      className="block w-full overflow-hidden bg-stone-100 cursor-pointer"
                    >
                      <img
                        src={safeCover}
                        alt={pub.title}
                        className="w-full h-44 object-cover hover:scale-[1.02] transition-transform duration-300"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).parentElement!.style.display = 'none';
                        }}
                      />
                    </button>
                  )}

                  <div className="p-5 space-y-2.5" dir={pub.textDirection || 'ltr'}>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.12em]">
                      <span className="text-[#0B7A5A] truncate">{typeLabel}</span>
                      <span className="text-slate-400 shrink-0 font-normal normal-case tracking-normal">
                        {formatEditorialDate(pub.publishedAt || pub.createdAt)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRead(pub)}
                      className="text-start block w-full cursor-pointer group"
                    >
                      <h3 className="font-editorial-display text-xl text-slate-900 group-hover:text-[#0B7A5A] leading-snug line-clamp-2 transition-colors">
                        {pub.title}
                      </h3>
                    </button>

                    {pub.deck && pub.deck !== pub.title && (
                      <p className="font-editorial-body text-xs text-slate-600 leading-relaxed line-clamp-2">
                        {pub.deck}
                      </p>
                    )}

                    <div className="pt-1 flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-800 truncate">{author}</span>
                      <span className="inline-flex items-center gap-1 shrink-0 text-[11px]">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>{Math.max(1, pub.readTimeMin || 2)}m</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="px-4 py-3 bg-[#FAF7F0] border-t border-stone-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleLike(pub)}
                      title={isLiked ? 'Unlike' : 'Like'}
                      className={`px-2 py-1 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                        isLiked
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-white border-stone-200 text-slate-600 hover:text-rose-700 hover:border-rose-200'
                      }`}
                    >
                      <Heart className={`w-3 h-3 ${isLiked ? 'fill-rose-600 text-rose-600' : ''}`} />
                      <span>{Number(pub.appreciationsCount) || 0}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenPdf(pub)}
                      title="Download PDF"
                      className="px-2 py-1 rounded-md border border-stone-200 bg-white hover:border-[#0B7A5A] text-slate-600 hover:text-[#0B7A5A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <FileDown className="w-3 h-3" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyLink(pub)}
                      title="Copy direct link to this writing"
                      className="px-2 py-1 rounded-md border border-stone-200 bg-white hover:border-[#0B7A5A] text-slate-600 hover:text-[#0B7A5A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      {isCopied ? <Check className="w-3 h-3 text-[#0B7A5A]" /> : <Link2 className="w-3 h-3" />}
                      <span>{isCopied ? 'Copied' : 'Link'}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {isAdmin && onEdit && (
                      <button
                        type="button"
                        onClick={() => onEdit(pub)}
                        title="Edit"
                        className="p-1.5 rounded-md text-slate-500 hover:text-[#0B7A5A] hover:bg-white cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isAdmin && onDelete && (
                      <button
                        type="button"
                        onClick={() => onDelete(pub)}
                        title="Delete"
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-600 hover:bg-white cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
