#!/usr/bin/env python3
"""Atomically publish a staged directory on Linux; never fall back to a partial swap."""
import ctypes
import os
import shutil
import sys

stage, dest = sys.argv[1:]
if not os.path.lexists(dest):
    os.rename(stage, dest)
else:
    if os.path.islink(dest) or not os.path.isdir(dest):
        raise SystemExit('existing output must be a real directory')
    libc = ctypes.CDLL(None, use_errno=True)
    renameat2 = libc.renameat2
    renameat2.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint]
    renameat2.restype = ctypes.c_int
    if renameat2(-100, os.fsencode(stage), -100, os.fsencode(dest), 2) != 0:
        err = ctypes.get_errno()
        raise OSError(err, os.strerror(err))
    shutil.rmtree(stage)
