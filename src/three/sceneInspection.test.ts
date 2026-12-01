import { describe, expect, it } from 'vitest';
import { inspectionOpening, visibleSceneRect, approachVisual } from './sceneInspection';

describe('scene inspection geometry', () => {
  it('slides an eight metre opening within the existing utility corridor', () => {
    expect(inspectionOpening(0)).toEqual({ left: -15, right: -7 });
    expect(inspectionOpening(100)).toEqual({ left: 9, right: 17 });
    expect(inspectionOpening(-50)).toEqual(inspectionOpening(0));
    expect(inspectionOpening(500)).toEqual(inspectionOpening(100));
    expect(inspectionOpening(NaN)).toEqual(inspectionOpening(50));
  });
  it('fits the safe rectangle and keeps positive dimensions on narrow viewports', () => {
    expect(visibleSceneRect(1440,900,{left:330,right:330,top:170,bottom:160})).toEqual({left:330,top:170,width:780,height:570});
    const rect=visibleSceneRect(390,400,{left:330,right:330,top:170,bottom:400});
    expect(rect.width).toBeGreaterThanOrEqual(160);
    expect(rect.height).toBeGreaterThanOrEqual(160);
    expect(rect.left+rect.width).toBeLessThanOrEqual(390);
    expect(rect.top+rect.height).toBeLessThanOrEqual(400);
  });
  it('smooths visual values at a frame-rate independent rate and snaps in reduced motion', () => {
    const one=approachVisual(0,1,.5,false);
    const half=approachVisual(approachVisual(0,1,.25,false),1,.25,false);
    expect(one).toBeCloseTo(half);
    expect(one).toBeGreaterThan(0);expect(one).toBeLessThan(1);
    expect(approachVisual(0,1,.01,true)).toBe(1);
  });
});
