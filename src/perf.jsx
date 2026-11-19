// 轻量虚拟列表：长日志 / 用例表滚动性能
import React, { useRef, useState, useEffect, useCallback } from 'react';

export function VirtualList({ items, rowHeight = 44, height = 360, overscan = 6, renderRow, className = '', empty }) {
  const sc = useRef(null);
  const [top, setTop] = useState(0);
  const onScroll = useCallback(() => { if (sc.current) setTop(sc.current.scrollTop); }, []);
  useEffect(() => { setTop(0); if (sc.current) sc.current.scrollTop = 0; }, [items.length]);
  if (!items.length) return empty || null;
  if (items.length <= 40) {
    return <div className={className} data-testid="vlist-full">{items.map((it, i) => renderRow(it, i))}</div>;
  }
  const start = Math.max(0, Math.floor(top / rowHeight) - overscan);
  const visible = Math.ceil(height / rowHeight) + overscan * 2;
  const end = Math.min(items.length, start + visible);
  const slice = items.slice(start, end);
  return (
    <div className={'vlist ' + className} ref={sc} onScroll={onScroll} style={{ height, overflow: 'auto' }} data-testid="vlist">
      <div style={{ height: items.length * rowHeight, position: 'relative' }}>
        <div style={{ position: 'absolute', top: start * rowHeight, left: 0, right: 0 }}>
          {slice.map((it, i) => renderRow(it, start + i))}
        </div>
      </div>
    </div>
  );
}
