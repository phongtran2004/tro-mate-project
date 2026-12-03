-- Hồ sơ định tuyến XE MÁY cho Việt Nam (Tro Mate)
--
-- Gốc: car.lua chính thức của osrm-backend v5.27.1 (/opt/car.lua trong image
-- ghcr.io/project-osrm/osrm-backend:v5.27.1, giấy phép BSD-2-Clause).
-- Mọi chỗ khác với car.lua đều có chú thích bắt đầu bằng "[XE MÁY]".
--
-- Mục tiêu: ước tính thời gian đi xe máy trong đô thị Việt Nam (TP.HCM, Hà Nội,
-- Đà Nẵng...) để hiển thị "~12 phút" từ phòng trọ tới trường học, bến xe...
-- Đây KHÔNG phải mô hình giao thông thời gian thực: tốc độ là tốc độ trung bình
-- theo loại đường, chưa tính kẹt xe giờ cao điểm.

api_version = 4

-- [XE MÁY] Dùng các thư viện lib/*.lua có sẵn trong image (đúng phiên bản đã
-- ghim) thay vì chép lại vào repo. osrm-extract chỉ tự thêm thư mục chứa
-- profile (/profiles) vào package.path, nên phải thêm /opt ở đây.
package.path = '/opt/?.lua;' .. package.path

Set = require('lib/set')
Sequence = require('lib/sequence')
Handlers = require("lib/way_handlers")
Relations = require("lib/relations")
TrafficSignal = require("lib/traffic_signal")
find_access_tag = require("lib/access").find_access_tag
limit = require("lib/maxspeed").limit
Utils = require("lib/utils")
Measure = require("lib/measure")

-- [XE MÁY] Tốc độ trung bình (km/h) theo loại đường, sát thực tế đô thị Việt Nam
-- (xe máy chạy chung làn, nhiều giao lộ, mật độ xe cao) thay vì tốc độ ô tô
-- ở châu Âu của car.lua (trunk 85, primary 65...).
-- Không có motorway/motorway_link: xe máy không được đi vào đường cao tốc
-- (Luật Giao thông đường bộ), xem thêm forbid_expressway() bên dưới.
local highway_speeds = {
  trunk           = 40,
  trunk_link      = 30,
  primary         = 40,
  primary_link    = 30,
  secondary       = 35,
  secondary_link  = 25,
  tertiary        = 30,
  tertiary_link   = 22,
  unclassified    = 25,
  residential     = 22,
  living_street   = 15,
  -- [XE MÁY] Hẻm thường được vẽ là service (service=alley) hoặc residential:
  -- xe máy đi được bình thường, chỉ chậm hơn đường chính.
  service         = 20,
  -- [XE MÁY] Đường đất/đường nội đồng: xe máy đi được (ô tô thì không),
  -- tốc độ thấp và còn bị giới hạn thêm bởi surface/tracktype.
  track           = 15
}

-- [XE MÁY] Trần tốc độ chung (km/h). Biển báo maxspeed (vd. 60, 80 trên quốc lộ)
-- chỉ được phép làm CHẬM hơn tốc độ theo loại đường, không làm nhanh hơn.
local MAX_SPEED = 50

function setup()
  return {
    properties = {
      max_speed_for_map_matching      = MAX_SPEED/3.6, -- [XE MÁY] 50 km/h -> m/s
      -- For routing based on duration, but weighted for preferring certain roads
      weight_name                     = 'routability',
      -- For shortest duration without penalties for accessibility
      -- weight_name                     = 'duration',
      -- For shortest distance without penalties for accessibility
      -- weight_name                     = 'distance',
      process_call_tagless_node      = false,
      u_turn_penalty                 = 20,
      continue_straight_at_waypoint  = true,
      use_turn_restrictions          = true,
      left_hand_driving              = false, -- Việt Nam đi bên phải
      -- [XE MÁY] Đèn tín hiệu ở đô thị Việt Nam có chu kỳ dài (30-90 giây);
      -- 10 giây là thời gian chờ trung bình ước lượng mỗi đèn (car.lua: 2 giây).
      traffic_light_penalty          = 10,
    },

    default_mode              = mode.driving,
    -- [XE MÁY] Tốc độ cho đường không có trong highway_speeds nhưng được gắn
    -- thẻ cho phép xe máy (vd. highway=path + motorcycle=yes). car.lua: 10.
    default_speed             = 15,
    oneway_handling           = true,
    side_road_multiplier      = 0.8,
    -- Giữ nguyên phạt rẽ của car.lua (hàm sigmoid theo góc rẽ trong process_turn)
    turn_penalty              = 7.5,
    speed_reduction           = 0.8,
    turn_bias                 = 1.075,
    cardinal_directions       = false,

    -- [XE MÁY] Tham số dùng bởi forbid_expressway(), limit_speed()
    -- và motorbike_penalties() bên dưới.
    max_speed                 = MAX_SPEED,
    forbidden_highways        = Set { 'motorway', 'motorway_link' },
    -- Hẻm hẹp hơn mức này mới bị ưu tiên thấp hơn khi chọn đường (car.lua: 3 m)
    narrow_width              = 1.5,

    -- [XE MÁY] Kích thước xe máy (kèm người lái) thay cho ô tô: hẻm có
    -- maxwidth/width 1-2 m, cổng hạn chế chiều cao... vẫn đi được.
    vehicle_height = 1.5, -- in meters
    vehicle_width = 0.8,  -- in meters
    vehicle_length = 2.0, -- in meters
    vehicle_weight = 250, -- in kilograms (xe + người)

    -- a list of suffixes to suppress in name change instructions. The suffixes also include common substrings of each other
    suffix_list = {
      'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'North', 'South', 'West', 'East', 'Nor', 'Sou', 'We', 'Ea'
    },

    barrier_whitelist = Set {
      'cattle_grid',
      'border_control',
      'toll_booth',
      'sally_port',
      'gate',
      'lift_gate',
      'no',
      'entrance',
      'height_restrictor',
      'arch',
      -- [XE MÁY] Cọc chắn/khối bê tông ở đầu hẻm chặn ô tô nhưng xe máy
      -- vẫn lách qua được.
      'bollard',
      'block'
    },

    -- [XE MÁY] Giá trị thẻ access cho phép xe máy (bỏ motorcar, hov của ô tô).
    access_tag_whitelist = Set {
      'yes',
      'motorcycle',
      'motor_vehicle',
      'vehicle',
      'permissive',
      'designated'
    },

    access_tag_blacklist = Set {
      'no',
      'agricultural',
      'forestry',
      'emergency',
      'psv',
      'customers',
      'private',
      'delivery',
      'destination'
    },

    -- tags disallow access to in combination with highway=service
    service_access_tag_blacklist = Set {
        'private'
    },

    restricted_access_tag_list = Set {
      'private',
      'delivery',
      'destination',
      'customers',
    },

    -- [XE MÁY] Thứ tự ưu tiên thẻ quyền đi: motorcycle trước, sau đó tới
    -- motor_vehicle, vehicle, access. Nhờ vậy đường gắn motorcycle=no bị cấm,
    -- còn motorcycle=yes được phép dù access=no.
    access_tags_hierarchy = Sequence {
      'motorcycle',
      'motor_vehicle',
      'vehicle',
      'access'
    },

    service_tag_forbidden = Set {
      'emergency_access'
    },

    -- [XE MÁY] Cấm rẽ / một chiều riêng cho xe máy (restriction:motorcycle,
    -- oneway:motorcycle, except=motorcycle).
    restrictions = Sequence {
      'motorcycle',
      'motor_vehicle',
      'vehicle'
    },

    classes = Sequence {
        'toll', 'motorway', 'ferry', 'restricted', 'tunnel'
    },

    -- classes to support for exclude flags
    excludable = Sequence {
        Set {'toll'},
        Set {'motorway'},
        Set {'ferry'}
    },

    avoid = Set {
      'area',
      -- 'toll',    -- uncomment this to avoid tolls
      'reversible',
      'impassable',
      'hov_lanes',
      'steps',
      'construction',
      'proposed'
    },

    speeds = Sequence {
      highway = highway_speeds
    },

    -- [XE MÁY] Hẻm (service=alley) là đường đi lại hằng ngày của xe máy nên
    -- chỉ ưu tiên thấp hơn nhẹ (car.lua: 0.5). Bãi xe, lối vào nhà giữ 0.5.
    service_penalties = {
      alley             = 0.9,
      parking           = 0.5,
      parking_aisle     = 0.5,
      driveway          = 0.5,
      ["drive-through"] = 0.5,
      ["drive-thru"] = 0.5
    },

    restricted_highway_whitelist = Set {
      'trunk',
      'trunk_link',
      'primary',
      'primary_link',
      'secondary',
      'secondary_link',
      'tertiary',
      'tertiary_link',
      'residential',
      'living_street',
      'unclassified',
      'service',
      'track'
    },

    construction_whitelist = Set {
      'no',
      'widening',
      'minor',
    },

    -- Phà (route=ferry) chở được xe máy
    route_speeds = {
      ferry = 5,
      shuttle_train = 10
    },

    bridge_speeds = {
      movable = 5
    },

    -- surface/trackype/smoothness
    -- values were estimated from looking at the photos at the relevant wiki pages

    -- max speed for surfaces
    surface_speeds = {
      asphalt = nil,    -- nil mean no limit. removing the line has the same effect
      concrete = nil,
      ["concrete:plates"] = nil,
      ["concrete:lanes"] = nil,
      paved = nil,

      cement = 80,
      compacted = 80,
      fine_gravel = 80,

      paving_stones = 60,
      metal = 60,
      bricks = 60,

      grass = 40,
      wood = 40,
      sett = 40,
      grass_paver = 40,
      gravel = 40,
      unpaved = 40,
      ground = 40,
      dirt = 40,
      pebblestone = 40,
      tartan = 40,

      cobblestone = 30,
      clay = 30,

      earth = 20,
      stone = 20,
      rocky = 20,
      sand = 20,

      mud = 10
    },

    -- max speed for tracktypes
    tracktype_speeds = {
      grade1 =  60,
      grade2 =  40,
      grade3 =  30,
      grade4 =  25,
      grade5 =  20
    },

    -- max speed for smoothnesses
    smoothness_speeds = {
      intermediate    =  80,
      bad             =  40,
      very_bad        =  20,
      horrible        =  10,
      very_horrible   =  5,
      impassable      =  0
    },

    -- http://wiki.openstreetmap.org/wiki/Speed_limits
    -- (giá trị lớn hơn MAX_SPEED đều bị limit_speed() cắt về MAX_SPEED)
    maxspeed_table_default = {
      urban = 50,
      rural = 90,
      trunk = 110,
      motorway = 130
    },

    -- List only exceptions
    maxspeed_table = {
      ["none"] = 140
    },

    relation_types = Sequence {
      "route"
    },

    -- classify highway tags when necessary for turn weights
    highway_turn_classification = {
    },

    -- classify access tags when necessary for turn weights
    access_turn_classification = {
    }
  }
end

-- [XE MÁY] Loại bỏ đường cao tốc (motorway, motorway_link): xe máy không được
-- đi vào cao tốc ở Việt Nam. Ngoại lệ duy nhất là đoạn được gắn thẻ rõ ràng
-- motorcycle=yes/designated/permissive trên OpenStreetMap.
local function forbid_expressway(profile, way, result, data)
  if profile.forbidden_highways[data.highway] then
    local motorcycle = way:get_value_by_key('motorcycle')
    if not (motorcycle and profile.access_tag_whitelist[motorcycle]) then
      result.forward_mode = mode.inaccessible
      result.backward_mode = mode.inaccessible
      return false
    end
  end
end

-- [XE MÁY] Giới hạn tốc độ: không vượt tốc độ theo loại đường và không vượt
-- MAX_SPEED. WayHandlers.maxspeed của car.lua lấy maxspeed × 0.8 làm tốc độ, nên
-- quốc lộ gắn maxspeed=80 sẽ thành 64 km/h, quá nhanh với xe máy trong phố.
local function limit_speed(profile, way, result, data)
  local cap = profile.max_speed
  local base = profile.speeds.highway[data.highway]
  if base and base < cap then
    cap = base
  end
  if result.forward_speed > cap then
    result.forward_speed = cap
  end
  if result.backward_speed > cap then
    result.backward_speed = cap
  end
end

-- [XE MÁY] Bản sao WayHandlers.penalties của car.lua, chỉ khác phần độ rộng:
-- car.lua phạt mọi đường rộng <= 3 m hoặc một làn hai chiều (hẻm nào cũng
-- dính), ở đây chỉ phạt đường hẹp hơn profile.narrow_width (1.5 m).
-- Các hệ số phạt này chỉ ảnh hưởng việc CHỌN đường (weight), không đổi thời gian.
local function motorbike_penalties(profile, way, result, data)
  local service_penalty = 1.0
  local service = way:get_value_by_key("service")
  if service and profile.service_penalties[service] then
    service_penalty = profile.service_penalties[service]
  end

  local width_penalty = 1.0
  local width_string = way:get_value_by_key("width")
  if width_string then
    local width = Measure.get_max_width(width_string)
    if width and width <= profile.narrow_width then
      width_penalty = 0.5
    end
  end

  local alternating_penalty = 1.0
  if data.oneway == "alternating" then
    alternating_penalty = 0.4
  end

  local sideroad_penalty = 1.0
  data.sideroad = way:get_value_by_key("side_road")
  if "yes" == data.sideroad or "rotary" == data.sideroad then
    sideroad_penalty = profile.side_road_multiplier
  end

  local penalty = math.min(service_penalty, width_penalty, alternating_penalty, sideroad_penalty)

  if profile.properties.weight_name == 'routability' then
    if result.forward_speed > 0 then
      result.forward_rate = (result.forward_speed * penalty) / 3.6
    end
    if result.backward_speed > 0 then
      result.backward_rate = (result.backward_speed * penalty) / 3.6
    end
    if result.duration > 0 then
      result.weight = result.duration / penalty
    end
  end
end

function process_node(profile, node, result, relations)
  -- parse access and barrier tags
  local access = find_access_tag(node, profile.access_tags_hierarchy)
  if access then
    if profile.access_tag_blacklist[access] and not profile.restricted_access_tag_list[access] then
      result.barrier = true
    end
  else
    local barrier = node:get_value_by_key("barrier")
    if barrier then
      --  check height restriction barriers
      local restricted_by_height = false
      if barrier == 'height_restrictor' then
         local maxheight = Measure.get_max_height(node:get_value_by_key("maxheight"), node)
         restricted_by_height = maxheight and maxheight < profile.vehicle_height
      end

      --  make an exception for rising bollard barriers
      local bollard = node:get_value_by_key("bollard")
      local rising_bollard = bollard and "rising" == bollard

      -- make an exception for lowered/flat barrier=kerb
      -- and incorrect tagging of highway crossing kerb as highway barrier
      local kerb = node:get_value_by_key("kerb")
      local highway = node:get_value_by_key("highway")
      local flat_kerb = kerb and ("lowered" == kerb or "flush" == kerb)
      local highway_crossing_kerb = barrier == "kerb" and highway and highway == "crossing"

      if not profile.barrier_whitelist[barrier]
                and not rising_bollard
                and not flat_kerb
                and not highway_crossing_kerb
                or restricted_by_height then
        result.barrier = true
      end
    end
  end

  -- check if node is a traffic light
  result.traffic_lights = TrafficSignal.get_value(node)
end

function process_way(profile, way, result, relations)
  -- the intial filtering of ways based on presence of tags
  -- affects processing times significantly, because all ways
  -- have to be checked.
  -- to increase performance, prefetching and intial tag check
  -- is done in directly instead of via a handler.

  -- in general we should  try to abort as soon as
  -- possible if the way is not routable, to avoid doing
  -- unnecessary work. this implies we should check things that
  -- commonly forbids access early, and handle edge cases later.

  -- data table for storing intermediate values during processing
  local data = {
    -- prefetch tags
    highway = way:get_value_by_key('highway'),
    bridge = way:get_value_by_key('bridge'),
    route = way:get_value_by_key('route')
  }

  -- perform an quick initial check and abort if the way is
  -- obviously not routable.
  -- highway or route tags must be in data table, bridge is optional
  if (not data.highway or data.highway == '') and
  (not data.route or data.route == '')
  then
    return
  end

  handlers = Sequence {
    -- set the default mode for this profile. if can be changed later
    -- in case it turns we're e.g. on a ferry
    WayHandlers.default_mode,

    -- [XE MÁY] bỏ đường cao tốc càng sớm càng tốt
    forbid_expressway,

    -- check various tags that could indicate that the way is not
    -- routable. this includes things like status=impassable,
    -- toll=yes and oneway=reversible
    WayHandlers.blocked_ways,
    WayHandlers.avoid_ways,
    WayHandlers.handle_height,
    WayHandlers.handle_width,
    WayHandlers.handle_length,
    WayHandlers.handle_weight,

    -- determine access status by checking our hierarchy of
    -- access tags, e.g: motorcycle, motor_vehicle, vehicle
    WayHandlers.access,

    -- check whether forward/backward directions are routable
    WayHandlers.oneway,

    -- check a road's destination
    WayHandlers.destinations,

    -- check whether we're using a special transport mode
    WayHandlers.ferries,
    WayHandlers.movables,

    -- handle service road restrictions
    WayHandlers.service,

    -- handle hov
    WayHandlers.hov,

    -- compute speed taking into account way type, maxspeed tags, etc.
    WayHandlers.speed,
    WayHandlers.maxspeed,
    WayHandlers.surface,
    -- [XE MÁY] cắt tốc độ theo loại đường và MAX_SPEED (phải chạy trước penalties)
    limit_speed,
    -- [XE MÁY] thay WayHandlers.penalties
    motorbike_penalties,

    -- compute class labels
    WayHandlers.classes,

    -- handle turn lanes and road classification, used for guidance
    WayHandlers.turn_lanes,
    WayHandlers.classification,

    -- handle various other flags
    WayHandlers.roundabouts,
    WayHandlers.startpoint,
    WayHandlers.driving_side,

    -- set name, ref and pronunciation
    WayHandlers.names,

    -- set weight properties of the way
    WayHandlers.weights,

    -- set classification of ways relevant for turns
    WayHandlers.way_classification_for_turn
  }

  WayHandlers.run(profile, way, result, data, handlers, relations)

  if profile.cardinal_directions then
      Relations.process_way_refs(way, relations, result)
  end
end

function process_turn(profile, turn)
  -- Use a sigmoid function to return a penalty that maxes out at turn_penalty
  -- over the space of 0-180 degrees.  Values here were chosen by fitting
  -- the function to some turn penalty samples from real driving.
  local turn_penalty = profile.turn_penalty
  local turn_bias = turn.is_left_hand_driving and 1. / profile.turn_bias or profile.turn_bias

  if turn.has_traffic_light then
      turn.duration = profile.properties.traffic_light_penalty
  end

  if turn.number_of_roads > 2 or turn.source_mode ~= turn.target_mode or turn.is_u_turn then
    if turn.angle >= 0 then
      turn.duration = turn.duration + turn_penalty / (1 + math.exp( -((13 / turn_bias) *  turn.angle/180 - 6.5*turn_bias)))
    else
      turn.duration = turn.duration + turn_penalty / (1 + math.exp( -((13 * turn_bias) * -turn.angle/180 - 6.5/turn_bias)))
    end

    if turn.is_u_turn then
      turn.duration = turn.duration + profile.properties.u_turn_penalty
    end
  end

  -- for distance based routing we don't want to have penalties based on turn angle
  if profile.properties.weight_name == 'distance' then
     turn.weight = 0
  else
     turn.weight = turn.duration
  end

  if profile.properties.weight_name == 'routability' then
      -- penalize turns from non-local access only segments onto local access only tags
      if not turn.source_restricted and turn.target_restricted then
          turn.weight = constants.max_turn_weight
      end
  end
end

return {
  setup = setup,
  process_way = process_way,
  process_node = process_node,
  process_turn = process_turn
}
