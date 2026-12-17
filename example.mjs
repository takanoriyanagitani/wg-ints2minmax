/** @import {Bytes} from "./ints2minmax.mjs" */
/** @import {Stat} from "./ints2minmax.mjs" */
/** @import {GpuConfig} from "./ints2minmax.mjs" */
/** @import {GpuContext} from "./ints2minmax.mjs" */

import {
  gpuDone,
  gpuInit,
  stat2stdout,
  stdin2bufs2stats2merged,
} from "./ints2minmax.mjs";

/** @type {string} */
const shader = `

@group(0) @binding(0) var<storage, read>       input: array<i32>;
@group(0) @binding(1) var<storage, read_write> vstat: array<atomic<i32>, 2>;

var<workgroup> wgMin: array<i32, 32>;
var<workgroup> wgMax: array<i32, 32>;

@compute @workgroup_size(32, 1, 1)
fn main(
  @builtin(local_invocation_id) lid: vec3<u32>,
  @builtin(workgroup_id) wid: vec3<u32>,
  @builtin(num_workgroups) nwg: vec3<u32>,
){
  let localix = lid.x;
  let gstride = nwg.x * 32u;

  var lmin: i32 = 2147483647;
  var lmax: i32 = -2147483648;

  for (
    var idx = wid.x * 32u + localix;
    idx < arrayLength(&input);
    idx += gstride
  ){
    let ival: i32 = input[idx];
    lmin = min(lmin, ival);
    lmax = max(lmax, ival);
  }

  wgMin[localix] = lmin;
  wgMax[localix] = lmax;

  workgroupBarrier();

  for (var i: u32=0u; i<5u; i++){
    let stride: u32 = 16u >> i;
    if (localix < stride){
      wgMin[localix] = min(wgMin[localix], wgMin[localix+stride]);
      wgMax[localix] = max(wgMax[localix], wgMax[localix+stride]);
    }
    workgroupBarrier();
  }

  if(0u == localix){
    atomicMin(&vstat[0], wgMin[0]);
    atomicMax(&vstat[1], wgMax[0]);
  }
}

`;

/** @type {GpuConfig} */
const cfg = Object.freeze({
  shaderCode: shader,
  isize: 1 << 27,
});

const mainIO = () =>
  Promise.resolve().then((_) => {
    /** @type {Promise<GpuContext>} */
    const pctx = gpuInit(cfg)();
    return pctx;
  }).then((ctx) => {
    return Promise.resolve().then(async (_) => {
      /** @type {GPUDevice} */
      const dev = ctx.device;

      dev.addEventListener("uncapturederror", (ev) => {
        console.error(ev.error.message);
      });

      dev.lost.then(console.info);

      /** @type {Promise<Stat>} */
      const pmerged = stdin2bufs2stats2merged(ctx)();

      /** @type {Stat} */
      const merged = await pmerged;

      stat2stdout(merged)();
    })
      .finally(() => {
        return gpuDone(ctx)();
      });
  });

mainIO()
  .catch(console.error);
