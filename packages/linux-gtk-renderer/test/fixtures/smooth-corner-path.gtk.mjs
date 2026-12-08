import Gtk from 'gi://Gtk?version=4.0'
import Gsk from 'gi://Gsk?version=4.0'
import Graphene from 'gi://Graphene'
import Mason from 'gi://XplatMason?version=1.0'

Gtk.init()
const assert = (ok, message) => {
  if (!ok) {
    throw new Error(message)
  }
}
const corner = [999, 0, 0.65, 4, 1]
const input = [...corner, ...corner, ...corner, ...corner]
const path = Mason.smooth_corner_path(150, 40, input)
assert(path !== null, 'Mason pill path')
const point = (x, y) => new Graphene.Point({ x, y })
const contains = (x, y) => path.in_fill(point(x, y), Gsk.FillRule.WINDING)
assert(contains(75, 20), 'pill center is inside')
assert(!contains(1, 1), 'pill corner is outside')
const [hasBounds, bounds] = path.get_bounds()
assert(hasBounds && bounds.get_width() === 150 && bounds.get_height() === 40, 'pill bounds')
assert(Mason.smooth_corner_path(150, 40, [1]) === null, 'invalid config rejected')
const arc = [16, 4, 0.65, 4, 1]
const arcPath = Mason.smooth_corner_path(100, 60, [...arc, ...arc, ...arc, ...arc])
assert(arcPath.in_fill(point(50, 30), Gsk.FillRule.WINDING), 'arc center')
assert(!arcPath.in_fill(point(1, 1), Gsk.FillRule.WINDING), 'arc corner')
print('Mason pill, arc, bounds, containment and invalid input passed')
