/**
 * @typedef {import('../node_modules/ava/types/test-fn').ExecutionContext} ExecutionContext
 */
const path = require('path')
/** @type {import('ava').default} */
const test = require('ava')
const { readOcad } = require('..')
const Crs = require('../src/ocad-reader/crs')
const TdPoly = require('../src/ocad-reader/td-poly')

const { Buffer } = require('buffer')

test('too small files can not be opened', async (/** @type {ExecutionContext} */ t) => {
  await t.throwsAsync(() => readOcad(Buffer.alloc(10)))
})

test('can open valid file', async (/** @type {ExecutionContext} */ t) => {
  const map = await readOcad(path.join(__dirname, 'data', 'basic-1.ocd'))
  t.is(12, map.header.version, 'Version mismatch')
  t.is(0, map.header.subVersion, 'Subversion mismatch')
  t.is(0, map.header.subSubVersion, 'Subsubversion mismatch')
  t.is(4164, map.header.symbolIndexBlock, 'First symbol index block')
  t.is(5196, map.header.objectIndexBlock, 'First object index block')
})

test('can read symbols from file', async (/** @type {ExecutionContext} */ t) => {
  const map = await readOcad(path.join(__dirname, 'data', 'basic-1.ocd'))
  t.is(map.symbols.length, 289)
})

test('can read objects from file', async (/** @type {ExecutionContext} */ t) => {
  const map = await readOcad(path.join(__dirname, 'data', 'basic-1.ocd'))
  t.is(map.objects.length, 2)
})

test('can get CRS', async (/** @type {ExecutionContext} */ t) => {
  const map = await readOcad(path.join(__dirname, 'data', 'basic-1.ocd'))
  const crs = map.getCrs()
  t.is(316000, crs.easting)
  t.is(6404000, crs.northing)
  t.is(15000, crs.scale)
  t.is(3006, crs.code)
  t.is('EPSG', crs.catalog)
})

test('can convert to projected CRS', async (/** @type {ExecutionContext} */ t) => {
  const map = await readOcad(path.join(__dirname, 'data', 'basic-1.ocd'))
  const crs = map.getCrs()
  t.deepEqual([316000, 6404000], crs.toProjectedCoord([0, 0]))
})

test('can convert to map coord', async (/** @type {ExecutionContext} */ t) => {
  const map = await readOcad(path.join(__dirname, 'data', 'basic-1.ocd'))
  const crs = map.getCrs()
  t.deepEqual([0, 0], crs.toMapCoord([316000, 6404000]))
})

test('rotates map coordinates about the projected origin', t => {
  const crs = new Crs({ x: '1000', y: '2000', m: '10000', a: '90' })
  const point = crs.toMapCoord([1002, 1997])

  t.false(point instanceof TdPoly)
  t.true(Math.abs(point[0] - 30) < 1e-9)
  t.true(Math.abs(point[1] - 20) < 1e-9)
})

test('round-trips TdPoly coordinates and flags with grivation', t => {
  const crs = new Crs({ x: '1000', y: '2000', m: '15000', a: '-30' })
  const point = new TdPoly(120, -45, 1, 8)
  const result = crs.toMapCoord(crs.toProjectedCoord(point))

  if (!(result instanceof TdPoly)) return t.fail('Expected TdPoly')
  t.is(result.xFlags, point.xFlags)
  t.is(result.yFlags, point.yFlags)
  t.true(Math.abs(result[0] - point[0]) < 1e-9)
  t.true(Math.abs(result[1] - point[1]) < 1e-9)
})

test('uses zero rotation when grivation is missing', t => {
  const crs = new Crs({ x: '0', y: '0', m: '10000' })
  const point = crs.toMapCoord([5, 10])
  t.true(Math.abs(point[0] - 50) < 1e-9)
  t.true(Math.abs(point[1] - 100) < 1e-9)
  t.deepEqual(crs.toProjectedCoord([50, 100]), [5, 10])
})
