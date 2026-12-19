# luci-app-npu（ZTE ZX279133 NPU 芯片状态）

面向 **ZTE ZX279133（NPPT / PPU 硬件卸载）** 的只读 LuCI 状态页，适配在 `pbs05/ponwrt` fork 中。
菜单路径：`状态 → ZTE NPU 芯片状态`（`/cgi-bin/luci/admin/status/npu`），每 5 秒自动刷新。

> 说明：检查 `pbs05/ponwrt` 及其公开 PR / release rootfs 后，未发现其包含 `status/npu` 页面
> （其 NPU 相关公开资料只有 Airoha NPU 固件与 `docs/airoha/npu-observability.md`）。
> 因此本页基于 ZWRT 已有 `luci-app-npu 1.1.0` 的 rpcd/ACL 骨架，参考其“状态页”做法扩展为完整的
> ZTE NPU 芯片状态仪表盘；数据结构保持对 1.x 顶层字段兼容。

## 页面内容

- **概览 KPI**：硬件加速流数、AGE 总流表水位、ZCAM 热表水位与 host 数、Conntrack 会话。
- **芯片 / NPPT 能力**：板型、CPU 核数与频率、SoC 温度、负载、内核版本、`offload_info`
  的 API / ready / generation、PPU 固件版本、硬件修订、写完成验证、能力位解码
  （ZCAM / DDR / HOST_VID0 / WANID / STATS / AGE / PPU_MCODE / LAN_VID_KEY / WAN_VID_KEY / NAT66_PREFIX / TUN_4IN6）
  以及 IKEY / STAT / AGE / DDR 表深。
- **NPU 硬件流表**：ZCAM、IKEY、STAT、AGE、DDR 五层使用率进度条与 `full_zcam` 水位。
- **L2 桥接 / 硬件 FDB**：`zx279133-l2br` 的 PPU armed、VID key、WAN 口、FDB 软/硬件计数与各槽位表。
- **硬件 QoS（SQM-NPU）**：`npu_qos` 的版本、SEDDR、PLCR 桶、full_sqm 及各接口速率/队列/下发一致性。
- **卸载特性卡片**：`npu_tun` 隧道、`npu_esp_rss` IPsec ESP RSS、`zx279133-mcast` 组播、
  `zx279133_wifi` WiFi、`zx279133-tm` TM 缓冲管理。
- **WANID 会话表**：活跃 PPPoE/静态 WANID 的 SIP、MAC、MTU、SID、用户数、SNAT/DNAT、4in6。
- **会话与异常**：submitted / retired / refused / uncertain / full_zcam / tun4in6 / conntrack。
- **内核模块与参数**：`npu`、`npu_pon`、`fnoffload` 模块信息，以及模块参数折叠面板。

## 数据源（全部只读，缺失自动降级）

| 数据 | 来源 |
| --- | --- |
| 流表汇总 | `/sys/kernel/debug/zte-fnoffload-*/control`（写入 `summary` 后读回） |
| 能力位 / 表深 | `/sys/devices/platform/soc/19000000.ethernet/offload_info` |
| 硬件 QoS | `/sys/devices/platform/soc/19000000.ethernet/npu_qos` |
| 隧道 / ESP | `.../npu_tun`、`.../npu_esp_rss` |
| L2 / 组播 / WiFi / WANID / TM | `/sys/kernel/debug/zx279133-{l2br,mcast,wifi,wanid,tm}*` |
| 模块 / 参数 | `/proc/modules`、`/sys/module/{npu,npu_pon}/parameters/*` |
| 芯片 / 系统 | `/tmp/sysinfo/model`、`/proc/cpuinfo`、thermal、cpufreq、`/proc/loadavg`、`/proc/uptime` |
| 会话 | `/proc/sys/net/netfilter/nf_conntrack_{count,max}` |

rpcd 只暴露只读 `luci.npu.status`，ACL 仅授予 `read.ubus`，不写入任何配置或硬件状态。

## 目录结构

```
package/zte/luci-app-npu/
├── Makefile
├── README.md
├── htdocs/luci-static/resources/view/status/npu.js
└── root/usr/share/
    ├── luci/menu.d/luci-app-npu.json
    └── rpcd/
        ├── acl.d/luci-app-npu.json
        └── ucode/luci.npu
```

## 安装 / 编译

```sh
# 放入 ZWRT / OpenWrt 源码树
cp -r package/zte/luci-app-npu <zwrt>/package/zte/
cd <zwrt>
make package/zte/luci-app-npu/compile V=s
```

`postinst` 会设置 `/usr/share/rpcd/ucode/luci.npu` 权限、重启 rpcd 并清理 LuCI index cache。

## 兼容性

- 依赖 `luci-base`、`ucode-mod-fs`。
- 主要数据源路径按 ZTE ZX279133 ZWRT 7.3.x（`STAR SG350H`）实测；缺失的 debugfs/sysfs 文件会返回空值，
  页面仍可显示其余信息。
- 版本 `2.0.0-r1`，基于此前 `luci-app-npu 1.1.0-r2` 扩展；保留原 `luci.npu.status` 顶层字段。