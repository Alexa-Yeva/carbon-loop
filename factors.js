/*
 * 碳循 · 排放因子库
 * 说明：教学演示数据，参考 IPCC 2006 指南、生态环境部公布的全国电网平均排放因子、
 *       以及公开生命周期评价文献。数值为近似值，用于演示核算方法，不作为正式碳核算依据。
 * 单位：kg CO2e / 活动单位
 */
const CARBON_FACTORS = {
  transport: {
    name: "出行",
    icon: "M3 17h18M5 17v-4l2-5h10l2 5v4M7 17v2m10-2v2",
    items: [
      { id: "car",     label: "私家车（汽油）", unit: "km/月",   factor: 0.192, default: 200 },
      { id: "bus",     label: "公交车",         unit: "km/月",   factor: 0.057, default: 60  },
      { id: "metro",   label: "地铁",           unit: "km/月",   factor: 0.041, default: 100 },
      { id: "flight",  label: "飞机（短途）",   unit: "km/年",   factor: 0.255, default: 0   },
      { id: "bike",    label: "步行/骑行",      unit: "km/月",   factor: 0,     default: 20  }
    ]
  },
  diet: {
    name: "饮食",
    icon: "M4 3v7a3 3 0 006 0V3M7 3v18M17 3c-2 3-2 7 0 9v9",
    items: [
      { id: "redmeat", label: "红肉",           unit: "餐/周",   factor: 3.10,  default: 3  },
      { id: "whitemeat",label:"白肉/禽类",      unit: "餐/周",   factor: 1.20,  default: 4  },
      { id: "veg",     label: "素食",           unit: "餐/周",   factor: 0.45,  default: 6  },
      { id: "dairy",   label: "乳制品",         unit: "份/天",   factor: 0.90,  default: 1  }
    ]
  },
  home: {
    name: "居家",
    icon: "M3 11l9-8 9 8M5 10v10h14V10M9 20v-6h6v6",
    items: [
      { id: "power",   label: "用电",           unit: "kWh/月",  factor: 0.5703,default: 120 },
      { id: "water",   label: "用水",           unit: "吨/月",   factor: 0.34,  default: 8   },
      { id: "gas",     label: "天然气",         unit: "m³/月",   factor: 2.16,  default: 5   }
    ]
  },
  shopping: {
    name: "消费",
    icon: "M6 8h12l1 12H5L6 8zM9 8V6a3 3 0 016 0v2",
    items: [
      { id: "online",  label: "网购",           unit: "件/月",   factor: 0.80,  default: 6   },
      { id: "clothes", label: "新衣",           unit: "件/季",   factor: 15.0,  default: 3   },
      { id: "digital", label: "数码新品",       unit: "件/年",   factor: 120.0, default: 0   }
    ]
  },
  waste: {
    name: "废弃物",
    icon: "M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13",
    items: [
      { id: "trash",   label: "生活垃圾",       unit: "kg/周",   factor: 0.50,  default: 7   },
      { id: "recycle", label: "回收利用",       unit: "kg/周",   factor: -0.30, default: 2   }
    ]
  }
};

/* 把带时间单位的量归一到"月"。
   飞机按年 → /12；新衣按季 → /3；数码按年 → /12；其余按周 → *4.345；按天 → *30.4 */
const UNIT_TO_MONTH = {
  "km/月": 1, "餐/周": 4.345, "份/天": 30.4, "kWh/月": 1, "吨/月": 1,
  "m³/月": 1, "件/月": 1, "件/季": 1 / 3, "件/年": 1 / 12,
  "kg/周": 4.345
};

/* 等效换算基准 */
const EQUIVALENCE = {
  treePerYear: 18.3,      // 一棵成年树一年吸收约 18.3 kg CO2
  carKm: 0.192,           // 私家车每公里
  phoneCharge: 0.008,     // 手机充满一次约 0.008 kg CO2e
  nationalMonthly: 660    // 中国人均月碳足迹近似参考值（教学用）
};

/* 演示模式建议库：按类别给出可执行建议 */
const DEMO_ADVICE = {
  transport: [
    { action: "将每周 2 天通勤改为地铁或骑行", reduction: 12, difficulty: "低" },
    { action: "合并同向出行，减少私家车冷启动次数", reduction: 8, difficulty: "低" },
    { action: "一年内的飞机出行改为高铁替代", reduction: 45, difficulty: "中" }
  ],
  diet: [
    { action: "每周设置 2 天无肉日，用豆制品替代红肉", reduction: 26, difficulty: "中" },
    { action: "减少红肉份量，增加当季本地蔬果比例", reduction: 15, difficulty: "低" }
  ],
  home: [
    { action: "空调夏季设为 26℃ 并配合风扇", reduction: 18, difficulty: "低" },
    { action: "更换 LED 灯具，随手关闭待机电源", reduction: 10, difficulty: "低" },
    { action: "洗衣机满载运行，水温选择冷水档", reduction: 6, difficulty: "低" }
  ],
  shopping: [
    { action: "网购选择合并发货，减少包装与配送频次", reduction: 9, difficulty: "低" },
    { action: "延长衣物使用周期，优先二手与租赁", reduction: 20, difficulty: "中" }
  ],
  waste: [
    { action: "做好厨余分类，提高可回收物比例", reduction: 11, difficulty: "低" },
    { action: "自带水杯与购物袋，减少一次性用品", reduction: 5, difficulty: "低" }
  ]
};
