'use strict';
'require view';
'require poll';
'require rpc';

var callStatus = rpc.declare({
	object: 'luci.npu',
	method: 'status',
	expect: { '': {} }
});

var COLORS = {
	blue: '#3b82f6',
	green: '#10b981',
	amber: '#f59e0b',
	red: '#ef4444',
	gray: '#64748b',
	cyan: '#06b6d4',
	purple: '#8b5cf6'
};

var C = {
	border: 'var(--border-color-medium, rgba(127,127,127,.24))',
	bg: 'var(--background-color-high, rgba(127,127,127,.06))',
	muted: 'var(--text-color-low, #888)',
	text: 'var(--text-color-high, inherit)'
};

function n(v, d) {
	return (v === null || v === undefined) ? (d === undefined ? 0 : d) : v;
}

function fmt(v) {
	var x = Number(v);

	if (!isFinite(x))
		return String(v === null || v === undefined ? '-' : v);

	return x.toLocaleString('en-US');
}

function pct(used, total) {
	if (!total)
		return 0;

	return Math.max(0, Math.min(100, (Number(used) / Number(total)) * 100));
}

function humanBytes(v) {
	var x = Number(v) || 0;

	if (x >= 1073741824) return (x / 1073741824).toFixed(2) + ' GiB';
	if (x >= 1048576) return (x / 1048576).toFixed(1) + ' MiB';
	if (x >= 1024) return (x / 1024).toFixed(1) + ' KiB';
	return x + ' B';
}

function humanUptime(sec) {
	var s = Number(sec) || 0;
	var d = Math.floor(s / 86400); s %= 86400;
	var h = Math.floor(s / 3600); s %= 3600;
	var m = Math.floor(s / 60);

	if (d > 0) return d + ' 天 ' + h + ' 小时 ' + m + ' 分';
	if (h > 0) return h + ' 小时 ' + m + ' 分';
	return m + ' 分';
}

function humanRate(kbps) {
	var x = Number(kbps) || 0;

	if (x >= 1000000)
		return (x / 1000000).toFixed(2) + ' Gbps';
	if (x >= 1000)
		return (x / 1000).toFixed(1) + ' Mbps';
	return x + ' kbps';
}

function pctColor(p) {
	if (p >= 85) return COLORS.red;
	if (p >= 60) return COLORS.amber;
	return COLORS.green;
}

function badge(text, color) {
	return E('span', {
		'style': 'display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;' +
			'font-size:12px;line-height:18px;font-weight:600;white-space:nowrap;' +
			'color:' + (color || COLORS.gray) + ';' +
			'background:' + (color || COLORS.gray) + '1f;' +
			'border:1px solid ' + (color || COLORS.gray) + '40;'
	}, [ String(text) ]);
}

function okBadge(cond, on, off) {
	return cond ? badge(on || '启用', COLORS.green) : badge(off || '关闭', COLORS.gray);
}

function bar(used, total, color) {
	var p = pct(used, total);

	return E('div', {
		'style': 'height:7px;border-radius:999px;background:' + C.bg + ';overflow:hidden;min-width:110px;border:1px solid ' + C.border
	}, [
		E('div', {
			'style': 'height:100%;width:' + p.toFixed(1) + '%;border-radius:999px;background:' + (color || pctColor(p))
		}, [])
	]);
}

function panel(title, right, body) {
	return E('div', {
		'style': 'border:1px solid ' + C.border + ';border-radius:12px;padding:16px 18px;background:' + C.bg
	}, [
		E('div', {
			'style': 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px;flex-wrap:wrap'
		}, [
			E('div', { 'style': 'font-weight:600;font-size:15px' }, [ title ]),
			right ? E('div', { 'style': 'display:flex;gap:6px;flex-wrap:wrap;align-items:center' }, right) : E('span')
		]),
		body
	]);
}

function grid(minWidth, children) {
	return E('div', {
		'style': 'display:grid;grid-template-columns:repeat(auto-fit,minmax(' + minWidth + 'px,1fr));gap:12px'
	}, children);
}

function kvRows(rows) {
	return E('div', { 'style': 'display:flex;flex-direction:column;gap:6px' }, rows.map(function(r) {
		var label = Array.isArray(r) ? r[0] : r.label;
		var value = Array.isArray(r) ? r[1] : r.value;
		var isNode = value && typeof value === 'object' && value.nodeType;

		return E('div', {
			'style': 'display:flex;justify-content:space-between;align-items:center;gap:12px;' +
				'padding:5px 0;border-bottom:1px dashed ' + C.border + ';font-size:13px'
		}, [
			E('span', { 'style': 'color:' + C.muted + ';flex-shrink:0' }, [ String(label) ]),
			E('span', { 'style': 'text-align:right;font-variant-numeric:tabular-nums;word-break:break-word' },
				[ isNode ? value : String(value) ])
		]);
	}));
}

function facts(items) {
	return grid(170, items.map(function(it) {
		return E('div', {
			'style': 'border:1px solid ' + C.border + ';border-radius:9px;padding:9px 11px;background:' + C.bg
		}, [
			E('div', { 'style': 'font-size:11px;color:' + C.muted + ';margin-bottom:3px' }, [ String(it.label) ]),
			E('div', { 'style': 'font-size:14px;font-weight:600;word-break:break-word;font-variant-numeric:tabular-nums' },
				[ it.node ? it.node : String(it.value) ]),
			it.hint ? E('div', { 'style': 'font-size:11px;color:' + C.muted + ';margin-top:2px' }, [ String(it.hint) ]) : ''
		]);
	}));
}

function kpi(label, value, sub, color, used, total) {
	var p = pct(used, total);

	return E('div', {
		'style': 'border:1px solid ' + C.border + ';border-radius:12px;padding:13px 15px;background:' + C.bg +
			'border-top:3px solid ' + (color || COLORS.blue)
	}, [
		E('div', { 'style': 'font-size:12px;color:' + C.muted + ';margin-bottom:4px' }, [ label ]),
		E('div', { 'style': 'font-size:24px;font-weight:700;line-height:1.15;font-variant-numeric:tabular-nums' }, [ value ]),
		E('div', { 'style': 'font-size:11px;color:' + C.muted + ';margin:5px 0 8px;min-height:16px' }, [ sub || '' ]),
		(used !== undefined && used !== null && total) ? bar(used, total, color) : E('div', { 'style': 'height:7px' })
	]);
}

function table(headers, rows, emptyText) {
	if (!rows || rows.length === 0)
		return E('div', { 'style': 'color:' + C.muted + ';font-size:13px;padding:8px 0' }, [ emptyText || '暂无数据' ]);

	return E('div', { 'style': 'overflow-x:auto' }, [
		E('table', { 'class': 'table', 'style': 'width:100%;border-collapse:collapse;font-size:13px' }, [
			E('thead', {}, [
				E('tr', {}, headers.map(function(h) {
					return E('th', {
						'style': 'text-align:left;padding:8px 10px;border-bottom:1px solid ' + C.border + ';color:' + C.muted +
							';font-weight:600;white-space:nowrap'
					}, [ h ]);
				}))
			]),
			E('tbody', {}, rows.map(function(r) {
				return E('tr', {}, r.map(function(cell, idx) {
					var isNode = cell && typeof cell === 'object' && cell.nodeType;

					return E('td', {
						'style': 'padding:8px 10px;border-bottom:1px solid ' + C.border + ';vertical-align:middle' +
							(idx === 0 ? '' : ';font-variant-numeric:tabular-nums')
					}, [ isNode ? cell : String(cell) ]);
				}));
			}))
		])
	]);
}

function miniStat(label, value) {
	return E('div', {
		'style': 'border:1px solid ' + C.border + ';border-radius:8px;padding:7px 10px;background:' + C.bg +
			';display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:12px'
	}, [
		E('span', { 'style': 'color:' + C.muted }, [ label ]),
		E('span', { 'style': 'font-weight:600;font-variant-numeric:tabular-nums' }, [ String(value) ])
	]);
}

function build(s) {
	var c = s.chip || {};
	var o = s.offload || {};
	var q = s.qos || {};
	var t = s.tun || {};
	var e = s.esp || {};
	var m = s.mcast || {};
	var w = s.wifi || {};
	var l2 = s.l2br || {};
	var tm = s.tm || {};
	var ikey = s.ikey || { used: 0, total: 4096 };
	var stat = s.stat || { used: 0, total: 1024 };
	var age = s.age || { used: 0, total: 253952 };
	var ddr = s.ddr || { used: 0, total: 262144 };
	var zcam = s.zcam || { used: 0, total: 5120 };
	var out = [];

	/* Header */
	out.push(E('div', {
		'style': 'display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:18px'
	}, [
		E('div', {}, [
			E('h2', { 'style': 'margin:0;font-size:22px;line-height:1.2' }, [ 'ZTE NPU 芯片状态' ]),
			E('div', { 'style': 'font-size:12px;color:' + C.muted + ';margin-top:6px' }, [
				(c.model || '未知设备') + (c.board ? ' · ' + c.board : '') +
				' · Linux ' + (c.kernel || s.kernel || '?') +
				' · 每 5 秒自动刷新'
			])
		]),
		E('div', { 'style': 'display:flex;gap:6px;flex-wrap:wrap;align-items:center' }, [
			badge(o.ready ? 'NPPT 就绪' : 'NPPT 未就绪', o.ready ? COLORS.green : COLORS.red),
			badge('NPPT API v' + n(o.api), COLORS.blue),
			badge('PPU ' + (o.ppu_version_valid ? o.ppu_version : '未上报'), o.ppu_version_valid ? COLORS.purple : COLORS.gray),
			badge('能力 ' + (o.capabilities_hex || '0x0'), COLORS.cyan),
			badge('运行 ' + humanUptime(c.uptime_s), COLORS.gray)
		])
	]));

	if (!s.ok) {
		out.push(E('div', {
			'style': 'border:1px solid ' + COLORS.amber + '66;background:' + COLORS.amber + '16;color:' + C.text +
				';border-radius:10px;padding:12px 14px;margin-bottom:16px;font-size:13px'
		}, [
			'未读取到 fnoffload 控制节点 summary（检查 kmod-zte-fnoffload / debugfs 是否已挂载）。下方仍显示已采集到的芯片、QoS 与接口状态。'
		]));
	}

	/* KPI cards */
	out.push(grid(220, [
		kpi('硬件加速流', fmt(s.submitted), 'tun4in6 ' + fmt(s.tun4in6) + ' · retired ' + fmt(s.retired) +
			' · refused ' + fmt(s.refused) + ' · uncertain ' + fmt(s.uncertain), COLORS.blue),
		kpi('总流表水位', fmt(age.used) + ' / ' + fmt(age.total), pct(age.used, age.total).toFixed(1) + '% · AGE 老化表',
			pctColor(pct(age.used, age.total)), age.used, age.total),
		kpi('ZCAM 热表', fmt(zcam.used) + ' / ' + fmt(zcam.total),
			(zcam_exactHint(s)) + ' · full ' + fmt(s.full_zcam), COLORS.purple, zcam.used, zcam.total),
		kpi('Conntrack 会话', fmt(s.conntrack) + ' / ' + fmt(s.conntrack_max),
			pct(s.conntrack, s.conntrack_max).toFixed(1) + '% 使用率', COLORS.cyan, s.conntrack, s.conntrack_max)
	]));

	/* Chip / NPPT */
	var capNodes = (o.capabilities_names && o.capabilities_names.length)
		? o.capabilities_names.map(function(x) { return badge(x, COLORS.cyan); })
		: [ E('span', { 'style': 'color:' + C.muted + ';font-size:12px' }, [ '未上报能力位' ]) ];

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('芯片 / NPPT 能力', [
			badge('offload_info', o.present ? COLORS.green : COLORS.gray),
			badge('世代 ' + n(o.generation), COLORS.gray)
		], E('div', { 'style': 'display:flex;flex-direction:column;gap:12px' }, [
			facts([
				{ label: '设备型号', value: c.model || '-', hint: c.board || '' },
				{ label: 'CPU', value: n(c.cpus) + ' 核 @ ' + (Number(c.freq_khz || 0) / 1000).toFixed(0) + ' MHz',
					hint: '负载 ' + (c.load1 || '-') + ' / ' + (c.load5 || '-') + ' / ' + (c.load15 || '-') },
				{ label: 'SoC 温度', value: (Number(c.temp_mc || 0) / 1000).toFixed(1) + ' °C', hint: 'thermal_zone' },
				{ label: '内核版本', value: c.kernel || s.kernel || '-', hint: 'fnoffload 设备 ' + (s.dev || '-') },
				{ label: 'NPPT API', value: 'v' + n(o.api) + ' · ready=' + n(o.ready),
					hint: 'generation=' + n(o.generation) },
				{ label: 'PPU 固件版本', value: o.ppu_version_valid ? o.ppu_version : '未上报',
					hint: 'ppu_version_valid=' + n(o.ppu_version_valid) },
				{ label: '硬件修订', value: o.hardware_revision_valid ? ('0x' + Number(o.hardware_revision).toString(16)) : '未上报',
					hint: 'hardware_revision_valid=' + n(o.hardware_revision_valid) },
				{ label: '写完成验证', value: o.write_completion_verified ? '已验证' : '未验证',
					hint: 'write_completion_verified=' + n(o.write_completion_verified) }
			]),
			E('div', {}, [
				E('div', { 'style': 'font-size:12px;color:' + C.muted + ';margin-bottom:6px' }, [
					'能力位 ' + (o.capabilities_hex || '0x0')
				]),
				E('div', { 'style': 'display:flex;gap:6px;flex-wrap:wrap' }, capNodes)
			]),
			grid(150, [
				miniStat('IKEY 表深', fmt(o.ikey_depth)),
				miniStat('STAT 表深', fmt(o.stat_depth)),
				miniStat('AGE 表深', fmt(o.age_depth)),
				miniStat('DDR 缓冲', humanBytes(o.ddr_bytes))
			])
		]))
	]));

	/* Flow tables */
	var flowRows = [
		[ 'ZCAM 热表', fmt(zcam.used) + ' / ' + fmt(zcam.total), pct(zcam.used, zcam.total).toFixed(1) + '%',
			bar(zcam.used, zcam.total, COLORS.purple), (s.zcam_exact ? '精确计数' : '下限估算') + ' · host ' + (s.zcam_hosts === null ? '-' : fmt(s.zcam_hosts)) ],
		[ 'IKEY 索引表', fmt(ikey.used) + ' / ' + fmt(ikey.total), pct(ikey.used, ikey.total).toFixed(1) + '%',
			bar(ikey.used, ikey.total), '硬件流键索引池' ],
		[ 'STAT 统计槽', fmt(stat.used) + ' / ' + fmt(stat.total), pct(stat.used, stat.total).toFixed(1) + '%',
			bar(stat.used, stat.total), fmt(s.stat_groups) + ' 个统计组' ],
		[ 'AGE 老化表', fmt(age.used) + ' / ' + fmt(age.total), pct(age.used, age.total).toFixed(1) + '%',
			bar(age.used, age.total), '老化时间槽' ],
		[ 'DDR 溢出区', fmt(ddr.used) + ' / ' + fmt(ddr.total), pct(ddr.used, ddr.total).toFixed(1) + '%',
			bar(ddr.used, ddr.total), '满 ZCAM 条目溢出' ]
	];

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('NPU 硬件流表', [
			badge('full_zcam ' + fmt(s.full_zcam) + ' / ' + fmt(s.full_zcam_threshold),
				s.full_zcam > s.full_zcam_threshold ? COLORS.red : COLORS.green)
		], table([ '层级', '使用 / 容量', '占比', '水位', '说明' ], flowRows))
	]));

	/* L2 / FDB */
	var slotRows = (l2.slots || []).map(function(sl, i) {
		return [
			'#' + i,
			sl.mode,
			sl.br,
			sl.pon,
			sl.ports,
			fmt(sl.fdb_sw) + ' / ' + fmt(sl.fdb_hw),
			sl.l3 ? 'L3' : 'L2',
			'act=' + n(sl.act),
			'GEM ' + (sl.gem || '-') + ' · TCONT ' + (sl.tcont || '-') + ' · USCH ' + (sl.usch || '-')
		];
	});

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('L2 桥接 / 硬件 FDB', [
			okBadge(l2.ppu_armed, 'PPU armed'),
			okBadge(l2.vid_key_active, 'VID key', 'VID key 关'),
			badge('WAN 口 ' + n(l2.active_wan_port), COLORS.blue)
		], E('div', { 'style': 'display:flex;flex-direction:column;gap:12px' }, [
			grid(150, [
				miniStat('活跃槽位', n(l2.active_count)),
				miniStat('PON 活跃槽位', n(l2.pon_active_count)),
				miniStat('FDB 缓存', fmt(l2.fdb_cache)),
				miniStat('FDB 硬件', fmt(l2.fdb_hw)),
				miniStat('d13u armed', n(l2.d13u_armed))
			]),
			table([ '槽位', '模式', '所属网桥', 'PON 口', '成员端口', 'FDB 软/硬', '路由', 'ACT', 'GEM / TCONT / USCH' ],
				slotRows, '未发现 zx279133-l2br 槽位')
		]))
	]));

	/* QoS */
	var qosRows = (q.ifaces || []).map(function(it) {
		return [
			it.name,
			it.hw_domain,
			n(it.ssch_port),
			fmt(it.rate_kbps) + ' kbps · ' + humanRate(it.rate_kbps),
			n(it.queues) + ' 队列' + (it.strict_queue ? ' · strict ' + n(it.strict_queue) : ''),
			it.applied ? badge('已应用', COLORS.green) : badge('未应用', COLORS.amber),
			it.uncertain ? badge('uncertain ' + n(it.uncertain), COLORS.amber) : badge('确定', COLORS.green)
		];
	});

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('硬件 QoS（SQM-NPU）', [
			okBadge(q.enabled, '已启用', '未启用'),
			okBadge(q.full_sqm, 'full_sqm'),
			badge('v' + n(q.version), COLORS.gray)
		], E('div', { 'style': 'display:flex;flex-direction:column;gap:12px' }, [
			grid(150, [
				miniStat('SEDDR 缓冲', n(q.seddr_mb) + ' MB'),
				miniStat('PLCR 桶', fmt(q.plcr_buckets)),
				miniStat('速率单位', q.rate_unit || 'kbps'),
				miniStat('上限单位', q.cap_unit || 'raw')
			]),
			table([ '接口', '硬件域', '硬件口', '速率', '队列', '下发', '一致性' ], qosRows, 'npu_qos 未上报接口')
		]))
	]));

	/* Offload feature cards */
	var tunCard = panel('隧道卸载（npu_tun）', [ okBadge(t.enabled, '启用', '关闭'), okBadge(t.active, 'active', 'inactive') ], kvRows([
		[ 'route / auto', n(t.route) + ' / ' + n(t.auto) + ' · PPU armed=' + n(t.ppu_armed) ],
		[ 'PPU PC', t.ppu_pc || '-' ],
		[ 'TUN 设备', (t.tun_dev || '-') + ' → ' + (t.bound_dev || '-') ],
		[ 'LAN', (t.lan_dev || '-') + ' · ' + (t.lan_gw_mac || '-') ],
		[ 'FakeIP', (t.fakeip4 || '-') + ' · ' + (t.fakeip6 || '-') ],
		[ '转发包 / 字节', fmt(t.rx_xmit_packets) + ' · ' + humanBytes(t.rx_xmit_bytes) ],
		[ '校验和有效', fmt(t.rx_csum_valid) ],
		[ 'route / bypass 命中', fmt(t.rx_route_hits) + ' / ' + fmt(t.rx_bypass_hits) ],
		[ 'ring 丢弃 / fallback', fmt(t.rx_ring_drops) + ' / ' + fmt(t.rx_fallbacks) ]
	]));

	var espCard = panel('IPsec ESP RSS', [ okBadge(e.enabled, '启用', '关闭'), okBadge(e.active, 'active', 'inactive') ], kvRows([
		[ 'IPv6 / 4in6', n(e.ipv6) + ' / ' + n(e.zfp_tnl_4in6) ],
		[ 'ESP RSS', okBadge(e.zfp_tnl_rss, '启用', '关闭') ],
		[ 'PPU PC', e.ppu_pc || '-' ],
		[ 'ZFP ESP PC', e.zfp_esp_pc || '-' ],
		[ 'ESP 哈希包数', fmt(e.rx_esp_hash_packets) ]
	]));

	var mcastCard = panel('组播卸载（zx279133-mcast）', [ okBadge(m.enabled, '启用', '关闭') ], kvRows([
		[ '活跃组 / ACL', fmt(m.active_groups) + ' / ' + fmt(m.active_acls) ],
		[ '同步次数', fmt(m.syncs) ],
		[ '安装 / 更新 / 移除', fmt(m.installs) + ' / ' + fmt(m.updates) + ' / ' + fmt(m.removals) ],
		[ '错误', fmt(m.errors) ],
		[ '跳过 ctrl / host / topo', fmt(m.skipped_ctrl) + ' / ' + fmt(m.skipped_host) + ' / ' + fmt(m.skipped_topo) ]
	]));

	var wifiCard = panel('WiFi 卸载（zx279133_wifi）', [ badge(w.mode || '-', COLORS.cyan), badge(w.soc || '-', COLORS.gray) ], kvRows([
		[ 'D15 / D16 / D17 / D21', n(w.d15) + ' / ' + n(w.d16) + ' / ' + n(w.d17) + ' / ' + n(w.d21) ],
		[ 'WMM QoS', okBadge(w.wmm_qos, '启用', '关闭') ],
		[ 'WOE', n(w.woe_present) + ' / enabled=' + n(w.woe_enabled) ],
		[ 'Stations', w.stas || '0' ],
		[ 'Reorder / red_relaxed', (w.reorder || '0') + ' / ' + n(w.red_relaxed) ],
		[ 'static_key', n(w.static_key) ]
	]));

	var tmCard = panel('TM 缓冲管理（zx279133-tm）', [ badge('enable ' + (tm.enable || '0'), COLORS.gray) ], kvRows([
		[ 'normal_count', fmt(tm.normal_count) ],
		[ 'jumbo_count', fmt(tm.jumbo_count) ],
		[ 'bppe_cnt / bppi_cnt', fmt(tm.bppe_cnt) + ' / ' + fmt(tm.bppi_cnt) ],
		[ 'fifo_cnt', fmt(tm.fifo_cnt) ]
	]));

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		grid(280, [ tunCard, espCard, mcastCard, wifiCard, tmCard ])
	]));

	/* WANID */
	var wanRows = (s.wanid || []).map(function(x) {
		return [
			'#' + x.index,
			(x.sip || '-') + ' · MTU ' + n(x.mtu),
			x.mac || '-',
			(x.pppoe ? 'PPPoE ' : 'static ') + (x.sid ? 'SID ' + fmt(x.sid) : 'SID -'),
			fmt(x.users),
			fmt(x.snat) + ' / ' + fmt(x.snat6) + ' / ' + fmt(x.dnat6),
			n(x.tun4in6) ? '4in6' : '-'
		];
	});

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('WANID 会话表', [ badge((s.wanid || []).length + ' 条活跃', COLORS.blue) ],
			table([ 'WANID', 'SIP / MTU', 'MAC', '类型 / SID', '用户数', 'SNAT / SNAT6 / DNAT6', '隧道' ],
				wanRows, '无活跃 WANID 会话'))
	]));

	/* Sessions & anomalies */
	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('会话与异常统计', [ badge('ctrl ' + (s.ok ? '在线' : '不可用'), s.ok ? COLORS.green : COLORS.red) ],
			grid(190, [
				miniStat('submitted', fmt(s.submitted)),
				miniStat('retired', fmt(s.retired)),
				miniStat('refused', fmt(s.refused)),
				miniStat('uncertain', fmt(s.uncertain)),
				miniStat('full_zcam', fmt(s.full_zcam) + ' / ' + fmt(s.full_zcam_threshold)),
				miniStat('full_zcam_fallback', fmt(s.full_zcam_fallback)),
				miniStat('tun4in6', fmt(s.tun4in6)),
				miniStat('stat_groups', fmt(s.stat_groups)),
				miniStat('zcam_exact', s.zcam_exact ? 'true' : 'false'),
				miniStat('zcam_hosts', s.zcam_hosts === null ? '-' : fmt(s.zcam_hosts)),
				miniStat('conntrack', fmt(s.conntrack) + ' / ' + fmt(s.conntrack_max)),
				miniStat('debugfs ctrl', s.ctrl ? '已发现' : '缺失')
			]))
	]));

	/* Modules & params */
	var modRows = (s.modules || []).map(function(md) {
		return [ md.name, humanBytes(md.size), fmt(md.refs), (md.deps || '-').replace(/,$/, '') || '-' ];
	});

	var paramItems = (s.params || []).map(function(p) {
		return E('div', {
			'style': 'display:flex;justify-content:space-between;gap:10px;padding:4px 8px;border-radius:6px;' +
				'background:' + C.bg + ';font-size:12px;font-family:monospace'
		}, [
			E('span', { 'style': 'color:' + C.muted }, [ p.group + '.' + p.name ]),
			E('span', { 'style': 'font-weight:600;text-align:right;word-break:break-all' }, [ String(p.value) ])
		]);
	});

	out.push(E('div', { 'style': 'margin-top:18px' }, [
		panel('内核模块与参数', [ badge((s.modules || []).length + ' 模块', COLORS.gray),
			badge((s.params || []).length + ' 参数', COLORS.gray) ], E('div', { 'style': 'display:flex;flex-direction:column;gap:12px' }, [
			table([ '模块', '大小', '引用计数', '依赖' ], modRows, '未加载 npu / npu_pon / fnoffload 模块'),
			E('details', {}, [
				E('summary', { 'style': 'cursor:pointer;font-size:13px;font-weight:600;padding:4px 0' }, [
					'展开 / 收起模块参数（' + (s.params || []).length + ' 项）'
				]),
				E('div', {
					'style': 'display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:6px;margin-top:8px'
				}, paramItems)
			])
		]))
	]));

	return out;
}

function zcam_exactHint(s) {
	return (s.zcam_exact ? '精确' : '估算') + ' · host ' + (s.zcam_hosts === null || s.zcam_hosts === undefined ? '-' : fmt(s.zcam_hosts));
}

function renderRoot(data) {
	return E('div', {
		'style': 'max-width:1180px;margin:0 auto;padding:4px 2px 28px;color:' + C.text
	}, build(data || {}));
}

return view.extend({
	load: function() {
		return callStatus();
	},

	render: function(data) {
		var root = renderRoot(data);

		poll.add(function() {
			return callStatus().then(function(res) {
				var next = renderRoot(res);
				if (root && root.parentNode)
					root.parentNode.replaceChild(next, root);
				root = next;
			});
		}, 5);

		return root;
	}
});