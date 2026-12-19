#
# Copyright (C) 2026 zhoufla
# Copyright (C) 2026 yousalovehanser (ZWRT / ZX279133 chip-status adaptation)
#
# This is free software, licensed under the GNU General Public License v2.
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=ZTE ZX279133 NPU 芯片状态
LUCI_DESCRIPTION:=只读显示 ZX279133 NPPT/PPU 芯片状态：固件与能力位、硬件流表水位、L2/FDB、硬件 QoS、隧道与 IPsec 卸载、WANID 会话及内核参数。
LUCI_DEPENDS:=+luci-base +ucode-mod-fs
LUCI_PKGARCH:=all

PKG_VERSION:=2.0.0
PKG_RELEASE:=1
PKG_MAINTAINER:=yousalovehanser
PKG_LICENSE:=GPL-2.0-only

include $(TOPDIR)/feeds/luci/luci.mk

# Restart rpcd after install so the new luci.npu ucode plugin appears on ubus.
define Package/luci-app-npu/postinst
#!/bin/sh
if [ -z "$${IPKG_INSTROOT}" ]; then
	chmod 755 /usr/share/rpcd/ucode/luci.npu 2>/dev/null
	/etc/init.d/rpcd restart >/dev/null 2>&1
	rm -f /tmp/luci-indexcache* 2>/dev/null
fi
exit 0
endef

# call BuildPackage - OpenWrt buildroot signature