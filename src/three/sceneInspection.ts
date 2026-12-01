export function inspectionOpening(position: number) {
  const percent = Number.isFinite(position) ? Math.min(100, Math.max(0, position)) : 50;
  // Travel follows actual buried mains (x=-13 through 16.6), not empty trench ends.
  const left = -15 + 24 * percent / 100;
  return { left, right: left + 8 };
}

/** Projection-only framing: opening UI never changes the user's camera pose. */
export function visibleSceneRect(width: number, height: number, insets: {left:number;right:number;top:number;bottom:number}) {
  const fit = (size:number, start:number, end:number) => {
    const a = Number.isFinite(start) ? Math.max(0,start) : 0;
    const b = Number.isFinite(end) ? Math.max(0,end) : 0;
    const scale = a+b > 0 ? Math.min(1,Math.max(0,size-160)/(a+b)) : 1;
    return { start: a*scale, size: Math.max(Math.min(160,size),size-(a+b)*scale) };
  };
  const x=fit(width,insets.left,insets.right),y=fit(height,insets.top,insets.bottom);
  return {left:x.start,top:y.start,width:x.size,height:y.size};
}

/** Environmental interpolation only; never interpolate measured power or flow direction. */
export function approachVisual(current:number,target:number,delta:number,immediate:boolean) {
  return immediate ? target : current+(target-current)*(1-Math.exp(-Math.max(0,delta)*3));
}
