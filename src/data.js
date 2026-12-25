export const layers = [
  { id: 'flights', name: '航班轨迹', en: 'FLIGHT TRAJECTORIES', icon: 'FL', color: '#68f7d2', count: 42 },
  { id: 'gps', name: 'GPS 干扰热力', en: 'GPS INTERFERENCE', icon: 'GPS', color: '#ffae57', count: 6 },
  { id: 'satellites', name: '卫星轨道', en: 'SATELLITE ORBITS', icon: 'SAT', color: '#7ab8ff', count: 16 },
  { id: 'ships', name: '海上交通', en: 'MARITIME TRAFFIC', icon: 'SEA', color: '#52d9ff', count: 38 },
  { id: 'nofly', name: '禁飞区区块', en: 'NO-FLY ZONES', icon: 'NF', color: '#ff6474', count: 5 },
  { id: 'outages', name: '互联网中断标注', en: 'INTERNET OUTAGES', icon: 'NET', color: '#c395ff', count: 9 },
  { id: 'events', name: '情报事件卡片', en: 'INTELLIGENCE EVENTS', icon: 'INT', color: '#f4e97c', count: 12 },
];

export const events = [
  { id: 1, type: 'GPS 干扰', name: '东地中海导航信号异常', lat: 34.8, lon: 33.2, offset: 12, time: '02:52:40', level: '高优先级', description: '局部区域出现持续导航信号衰减，多架次航空器报告定位漂移，干扰范围呈扩大趋势。' },
  { id: 2, type: '海上交通', name: '红海北部航道船只聚集', lat: 27.4, lon: 34.1, offset: 22, time: '05:16:20', level: '中优先级', description: '过去两小时内航道船舶密度上升 23%，部分商船降低航速，疑似受区域安全预警影响。' },
  { id: 3, type: '互联网中断', name: '区域骨干网络连接中断', lat: 50.4, lon: 30.5, offset: 31, time: '07:26:40', level: '高优先级', description: '多个网络探测节点同时离线，骨干线路丢包率显著升高，具体原因仍待多源数据交叉核验。' },
  { id: 4, type: '航班轨迹', name: '北大西洋航路异常偏航', lat: 49.2, lon: -32.4, offset: 43, time: '10:19:20', level: '关注', description: '三架次航班连续偏离计划航路，当前偏航幅度与高空急流变化相符，暂未发现次生风险。' },
  { id: 5, type: '禁飞区', name: '临时空域限制范围调整', lat: 39.1, lon: 47.8, offset: 55, time: '13:12:00', level: '高优先级', description: '临时禁飞区边界向东扩展，部分国际航路需要重新规划，建议同步检查相邻区域航班流量。' },
  { id: 6, type: '卫星轨道', name: '遥感卫星过境窗口开启', lat: 21.6, lon: 114.2, offset: 66, time: '15:50:24', level: '常规', description: '低轨遥感卫星进入目标区域观测窗口，可结合地面事件标记更新区域态势信息。' },
  { id: 7, type: '互联网中断', name: '海底光缆节点通信波动', lat: 1.3, lon: 103.8, offset: 74, time: '17:45:36', level: '中优先级', description: '关键通信枢纽出现时延波动，备用线路流量增加，尚未形成大范围服务中断。' },
  { id: 8, type: 'GPS 干扰', name: '霍尔木兹海峡信号拥塞', lat: 26.6, lon: 56.5, offset: 82, time: '19:40:48', level: '高优先级', description: '海峡周边导航信号质量下降，海上交通与干扰热力出现重叠，建议提升船舶动态监视频率。' },
  { id: 9, type: '海上交通', name: '马六甲海峡通航量回升', lat: 3.1, lon: 100.2, offset: 90, time: '21:36:00', level: '常规', description: '主要航道船舶流量恢复至日常均值，航速分布稳定，未检测到明显异常停留。' },
  { id: 10, type: '情报事件', name: '南海区域多源信号关联', lat: 14.5, lon: 115.4, offset: 96, time: '23:02:24', level: '中优先级', description: '卫星过境、船舶聚集与通信波动在时间上存在关联，建议持续观察但避免单一来源过度解读。' },
];

export const flights = [
  [31.2, 121.5, 51.5, -0.1], [22.3, 114.2, 35.6, 139.7], [25.0, 55.4, 48.8, 2.3],
  [1.35, 103.8, 35.5, 139.7], [40.6, -73.8, 51.5, -0.1], [34.0, -118.2, 35.7, 139.7],
  [-33.9, 151.2, 1.35, 103.8], [28.6, 77.2, 25.2, 55.3], [31.2, 121.5, 55.7, 37.6],
];

export const ships = [
  [29.9, 32.5], [27.1, 34.3], [25.6, 57.1], [26.2, 56.4], [3.4, 100.4], [1.2, 103.6],
  [12.6, 43.3], [14.2, 114.5], [18.2, 116.4], [35.4, 129.1], [31.4, 121.9], [36.1, -5.4],
  [37.9, 23.6], [51.9, 4.1], [54.2, 10.1], [6.4, 80.2], [-6.1, 106.8], [22.4, 113.9],
];

export const gpsZones = [[34.8, 33.2, 0.32], [26.6, 56.5, 0.26], [50.4, 30.5, 0.2], [31.8, 35.2, 0.16], [23.7, 58.2, 0.18], [55.7, 37.6, 0.15]];
export const noFlyZones = [[39.1, 47.8, 0.32], [33.5, 44.4, 0.25], [48.3, 38.0, 0.22], [15.4, 43.2, 0.2], [9.0, 45.2, 0.16]];
export const outages = [[50.4, 30.5], [1.3, 103.8], [41.0, 29.0], [31.2, 121.5], [19.1, 72.9], [-23.5, -46.6], [51.5, -0.1], [37.7, -122.4], [6.5, 3.4]];
