// ROOM 04 approved publication-design-config.json options.
export const options = {
  "template": [
    {
      "id": "classic",
      "label": "고전",
      "hanzi": "古典",
      "defaults": {
        "ink": "vermilion",
        "paper": "aged",
        "typeface": "traditional-serif",
        "ornament": "classic"
      }
    },
    {
      "id": "thought",
      "label": "사조",
      "hanzi": "思潮",
      "defaults": {
        "ink": "deep-blue",
        "paper": "ivory",
        "typeface": "modern-sans",
        "ornament": "geometric"
      }
    },
    {
      "id": "literary",
      "label": "문예",
      "hanzi": "文藝",
      "defaults": {
        "ink": "ink-green",
        "paper": "off-white",
        "typeface": "literary-script",
        "ornament": "none"
      }
    }
  ],
  "ink": [
    {
      "id": "vermilion",
      "label": "주홍",
      "hex": "#8D3C30"
    },
    {
      "id": "ink-green",
      "label": "묵록",
      "hex": "#465B49"
    },
    {
      "id": "deep-blue",
      "label": "심람",
      "hex": "#304656"
    },
    {
      "id": "tea-brown",
      "label": "다갈",
      "hex": "#79513C"
    },
    {
      "id": "ink-black",
      "label": "묵흑",
      "hex": "#30302D"
    }
  ],
  "paper": [
    {
      "id": "ivory",
      "label": "아이보리",
      "hex": "#F0E5CC"
    },
    {
      "id": "off-white",
      "label": "미색",
      "hex": "#F5F0E5"
    },
    {
      "id": "aged",
      "label": "고서색",
      "hex": "#E6D3B1"
    }
  ],
  "typeface": [
    {
      "id": "traditional-serif",
      "label": "전통 명조",
      "hanzi": "明朝"
    },
    {
      "id": "modern-sans",
      "label": "근대 고딕",
      "hanzi": "黑體"
    },
    {
      "id": "literary-script",
      "label": "문인 해서",
      "hanzi": "楷書"
    }
  ],
  "ornament": [
    {
      "id": "none",
      "label": "무장식"
    },
    {
      "id": "classic",
      "label": "고전 장식"
    },
    {
      "id": "geometric",
      "label": "기하학 장식"
    }
  ]
};

export function selectedDesign(design){
  const template=options.template.find(row=>row.id===design?.template);
  if(!template)return null;
  return {template:template.id,...template.defaults,...design.overrides};
}

export function chooseSample(design,group,id){
  if(!options[group]?.some(row=>row.id===id))throw Error('견본을 찾을 수 없습니다.');
  const overrides={...design?.overrides};
  if(group==='template')return {template:id,overrides};
  if(!design?.template)throw Error('먼저 지면 견본을 고르십시오.');
  overrides[group]=id;
  return {template:design.template,overrides};
}
