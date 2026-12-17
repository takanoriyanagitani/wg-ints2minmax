#!/bin/zsh

input1() {
	dd \
		if=/dev/zero \
		bs=1048576 \
		count=127 \
		status=none |
		cat \
			- \
			<(
				dd \
					if=/dev/zero \
					bs=1 \
					count=1048560 \
					status=none
			) \
			<(
				(
					printf 'ffff ffff'
					printf '0100 0000'
					printf 'ffff 0000'
					printf '0001 0000'
				) |
					xxd -r -ps
			)
}

input2() {
	dd \
		if=/dev/zero \
		bs=1048576 \
		count=16384 \
		status=progress
}

input1 | deno example.mjs
#input2 | \time -l deno example.mjs
