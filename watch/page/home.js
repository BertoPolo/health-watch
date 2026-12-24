import * as ui from '@zos/ui'
import * as sensors from '@zos/sensor'
import {readWatch} from './read'

const show=(n,unit='')=>n===null?'—':String(n)+unit
Page({
  build(){
    const snapshot=readWatch(sensors)
    const items=[
      'Uso: '+snapshot.wear,
      'Pasos '+show(snapshot.steps),
      'Sueño '+show(snapshot.minutes,' min'),
      'Tramos '+show(snapshot.stages),
      'Pulso '+show(snapshot.pulse,' lpm'),
      'SpO2 '+show(snapshot.oxygen,' %'),
      'Índice '+show(snapshot.stress),
      'Últimos datos · sin hora'
    ]
    items.forEach((text,i)=>{
      ui.createWidget(ui.widget.TEXT,{
        x:0,y:44+i*47,w:466,h:44,
        text_size:i===7?18:i===0?24:29,
        align_h:ui.align.CENTER_H,align_v:ui.align.CENTER_V,
        color:i===0?0x92e6c6:i===7?0xc2cec9:0xffffff,
        text
      })
    })
  }
})
