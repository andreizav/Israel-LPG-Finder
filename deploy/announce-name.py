#!/usr/bin/python3
"""Announces a .local name in the home network through avahi: announce-name.py <name> <IPv4>.

Needs no root: the name lives as long as this process. If avahi restarts, it exits and systemd starts it again.
"""

import sys

import dbus
from dbus.mainloop.glib import DBusGMainLoop
from gi.repository import GLib

AVAHI = "org.freedesktop.Avahi"
ANY_INTERFACE, IPV4 = -1, 0
# The address already has a reverse record: the name of the server itself.
NO_REVERSE = 16
COLLISION, FAILURE = 3, 4

name, address = sys.argv[1:]
DBusGMainLoop(set_as_default=True)
bus, loop = dbus.SystemBus(), GLib.MainLoop()
server = dbus.Interface(bus.get_object(AVAHI, "/"), AVAHI + ".Server")
group = dbus.Interface(bus.get_object(AVAHI, server.EntryGroupNew()), AVAHI + ".EntryGroup")


def state_changed(state, error):
    print("avahi state", int(state), error, flush=True)
    if state in (COLLISION, FAILURE):
        loop.quit()


group.connect_to_signal("StateChanged", state_changed)
bus.watch_name_owner(AVAHI, lambda owner: owner or loop.quit())
group.AddAddress(ANY_INTERFACE, IPV4, dbus.UInt32(NO_REVERSE), name, address)
group.Commit()
loop.run()
sys.exit(1)
