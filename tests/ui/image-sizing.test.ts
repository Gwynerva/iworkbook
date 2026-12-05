import {expect,it} from 'vitest'
import {imageSize,draggedImageWidth} from '../../shared/imageSizing'
it('ограничивает размер контейнером и сохраняет пропорции широких и высоких изображений',()=>{
 for(const ratio of [4,1,.25]){const size=imageSize(1000,ratio,300)!;expect(size.width).toBe(300);expect(Math.abs(size.height-size.width/ratio)).toBeLessThanOrEqual(.5)}
 expect(imageSize(1,2,300)?.width).toBe(32);expect(imageSize(100,2,20)?.width).toBe(20);expect(imageSize(NaN,2,300)).toBeUndefined()
})
it.each([.8,1,1.4])('переводит координаты жеста при масштабе %s один раз',scale=>{
 const start={width:200,ratio:2,scale,alignment:'left' as const,side:1 as const}
 expect(draggedImageWidth(start,50*scale,0)).toBeCloseTo(250)
 expect(draggedImageWidth({...start,alignment:'right',side:-1},-50*scale,0)).toBeCloseTo(250)
 expect(draggedImageWidth({...start,alignment:'center'},50*scale,0)).toBeCloseTo(300)
})
it('повторные движения считаются от начала жеста, без накопления и удвоения дельт',()=>{
 const start={width:200,ratio:2,scale:1,alignment:'center' as const,side:1 as const}
 expect(draggedImageWidth(start,20,0)).toBe(240);expect(draggedImageWidth(start,30,0)).toBe(260);expect(draggedImageWidth(start,0,0)).toBe(200)
})
