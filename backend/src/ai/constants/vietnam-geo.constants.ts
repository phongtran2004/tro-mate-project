/**
 * TRỌ MATE - VIETNAM GEOGRAPHICAL & UNIVERSITY CONSTANTS
 * Role: Senior Software Architect
 * Clean, structured, well-typed domain dictionaries for Semantic NLP & Geospatial Bounding Box queries.
 */

export interface DistrictEntity {
  name: string;
  province: string;
  keywords: string[];
}

export interface UniversityEntity {
  name: string;
  shortName: string;
  district: string;
  province: string;
  latitude: number;
  longitude: number;
  radiusKm: number;
  keywords: string[];
}

export const VIETNAM_DISTRICTS: DistrictEntity[] = [
  // TP. Hồ Chí Minh
  { keywords: ['gò vấp', 'go vap', 'govap', 'q.gv', 'q gv'], name: 'Gò Vấp', province: 'Hồ Chí Minh' },
  { keywords: ['bình thạnh', 'binh thanh', 'binhthanh', 'q.bt', 'q bt'], name: 'Bình Thạnh', province: 'Hồ Chí Minh' },
  { keywords: ['thủ đức', 'thu duc', 'thuduc', 'tp thủ đức', 'tp thu duc'], name: 'Thủ Đức', province: 'Hồ Chí Minh' },
  { keywords: ['tân bình', 'tan binh', 'tanbinh', 'q.tb', 'q tb'], name: 'Tân Bình', province: 'Hồ Chí Minh' },
  { keywords: ['tân phú', 'tan phu', 'tanphu', 'q.tp', 'q tp'], name: 'Tân Phú', province: 'Hồ Chí Minh' },
  { keywords: ['phú nhuận', 'phu nhuan', 'phunhuan', 'q.pn', 'q pn'], name: 'Phú Nhuận', province: 'Hồ Chí Minh' },
  { keywords: ['bình tân', 'binh tan', 'binhtan'], name: 'Bình Tân', province: 'Hồ Chí Minh' },
  { keywords: ['quận 1', 'quan 1', 'q1', 'q.1'], name: 'Quận 1', province: 'Hồ Chí Minh' },
  { keywords: ['quận 2', 'quan 2', 'q2', 'q.2'], name: 'Quận 2', province: 'Hồ Chí Minh' },
  { keywords: ['quận 3', 'quan 3', 'q3', 'q.3'], name: 'Quận 3', province: 'Hồ Chí Minh' },
  { keywords: ['quận 4', 'quan 4', 'q4', 'q.4'], name: 'Quận 4', province: 'Hồ Chí Minh' },
  { keywords: ['quận 5', 'quan 5', 'q5', 'q.5'], name: 'Quận 5', province: 'Hồ Chí Minh' },
  { keywords: ['quận 6', 'quan 6', 'q6', 'q.6'], name: 'Quận 6', province: 'Hồ Chí Minh' },
  { keywords: ['quận 7', 'quan 7', 'q7', 'q.7'], name: 'Quận 7', province: 'Hồ Chí Minh' },
  { keywords: ['quận 8', 'quan 8', 'q8', 'q.8'], name: 'Quận 8', province: 'Hồ Chí Minh' },
  { keywords: ['quận 9', 'quan 9', 'q9', 'q.9'], name: 'Quận 9', province: 'Hồ Chí Minh' },
  { keywords: ['quận 10', 'quan 10', 'q10', 'q.10'], name: 'Quận 10', province: 'Hồ Chí Minh' },
  { keywords: ['quận 11', 'quan 11', 'q11', 'q.11'], name: 'Quận 11', province: 'Hồ Chí Minh' },
  { keywords: ['quận 12', 'quan 12', 'q12', 'q.12'], name: 'Quận 12', province: 'Hồ Chí Minh' },
  { keywords: ['nhà bè', 'nha be'], name: 'Nhà Bè', province: 'Hồ Chí Minh' },
  { keywords: ['hóc môn', 'hoc mon'], name: 'Hóc Môn', province: 'Hồ Chí Minh' },
  { keywords: ['bình chánh', 'binh chanh'], name: 'Bình Chánh', province: 'Hồ Chí Minh' },
  { keywords: ['củ chi', 'cu chi'], name: 'Củ Chi', province: 'Hồ Chí Minh' },

  // Hà Nội
  { keywords: ['cầu giấy', 'cau giay'], name: 'Cầu Giấy', province: 'Hà Nội' },
  { keywords: ['đống đa', 'dong da'], name: 'Đống Đa', province: 'Hà Nội' },
  { keywords: ['hà đông', 'ha dong'], name: 'Hà Đông', province: 'Hà Nội' },
  { keywords: ['thanh xuân', 'thanh xuan'], name: 'Thanh Xuân', province: 'Hà Nội' },
  { keywords: ['hai bà trưng', 'hai ba trung'], name: 'Hai Bà Trưng', province: 'Hà Nội' },
  { keywords: ['ba đình', 'ba dinh'], name: 'Ba Đình', province: 'Hà Nội' },
  { keywords: ['hoàng mai', 'hoang mai'], name: 'Hoàng Mai', province: 'Hà Nội' },
  { keywords: ['nam từ liêm', 'nam tu liem'], name: 'Nam Từ Liêm', province: 'Hà Nội' },
  { keywords: ['bắc từ liêm', 'bac tu liem'], name: 'Bắc Từ Liêm', province: 'Hà Nội' },
  { keywords: ['tây hồ', 'tay ho'], name: 'Tây Hồ', province: 'Hà Nội' },
  { keywords: ['hoàn kiếm', 'hoan kiem'], name: 'Hoàn Kiếm', province: 'Hà Nội' },

  // Đà Nẵng
  { keywords: ['hải châu', 'hai chau'], name: 'Hải Châu', province: 'Đà Nẵng' },
  { keywords: ['thanh khê', 'thanh khe'], name: 'Thanh Khê', province: 'Đà Nẵng' },
  { keywords: ['sơn trà', 'son tra'], name: 'Sơn Trà', province: 'Đà Nẵng' },
  { keywords: ['ngũ hành sơn', 'ngu hanh son'], name: 'Ngũ Hành Sơn', province: 'Đà Nẵng' },
  { keywords: ['liên chiểu', 'lien chieu'], name: 'Liên Chiểu', province: 'Đà Nẵng' },
  { keywords: ['cẩm lệ', 'cam le'], name: 'Cẩm Lệ', province: 'Đà Nẵng' },
  { keywords: ['thành phố ninh bình', 'tp ninh bình', 'tp. ninh bình', 'tp ninh binh'], name: 'Thành phố Ninh Bình', province: 'Ninh Bình' },
];

export const VIETNAM_UNIVERSITIES: UniversityEntity[] = [
  // TP. Hồ Chí Minh
  {
    name: 'ĐH Bách Khoa TP.HCM (HCMUT)',
    shortName: 'HCMUT',
    district: 'Quận 10',
    province: 'Hồ Chí Minh',
    latitude: 10.7725,
    longitude: 106.6578,
    radiusKm: 2.5,
    keywords: ['bách khoa', 'bach khoa', 'hcmut', 'bk', 'dhbk', 'bkit', 'đh bách khoa', 'dh bach khoa', 'trg bách khoa', 'truong bach khoa'],
  },
  {
    name: 'ĐH Kinh Tế TP.HCM (UEH)',
    shortName: 'UEH',
    district: 'Quận 10',
    province: 'Hồ Chí Minh',
    latitude: 10.7601,
    longitude: 106.6669,
    radiusKm: 2.5,
    keywords: ['ueh', 'đh kinh tế', 'dh kinh te', 'kinh tế tp.hcm', 'kinh te tp.hcm', 'đại học kinh tế', 'dai hoc kinh te', 'trg kinh tế', 'truong kinh te'],
  },
  {
    name: 'ĐH Công Nghiệp TP.HCM (IUH)',
    shortName: 'IUH',
    district: 'Gò Vấp',
    province: 'Hồ Chí Minh',
    latitude: 10.8222,
    longitude: 106.6875,
    radiusKm: 2.5,
    keywords: ['iuh', 'công nghiệp tp.hcm', 'cong nghiep tp.hcm', 'đh công nghiệp', 'dh cong nghiep', 'đại học công nghiệp', 'trg công nghiệp'],
  },
  {
    name: 'ĐH HUTECH',
    shortName: 'HUTECH',
    district: 'Bình Thạnh',
    province: 'Hồ Chí Minh',
    latitude: 10.8016,
    longitude: 106.7144,
    radiusKm: 2.5,
    keywords: ['hutech', 'công nghệ tp.hcm', 'đh hutech', 'trg hutech'],
  },
  {
    name: 'ĐH Ngoại Thương Cơ sở 2 (FTU2)',
    shortName: 'FTU',
    district: 'Bình Thạnh',
    province: 'Hồ Chí Minh',
    latitude: 10.8032,
    longitude: 106.7118,
    radiusKm: 2.5,
    keywords: ['ftu', 'ftu2', 'ngoại thương', 'ngoai thuong', 'đh ngoại thương', 'dh ngoai thuong', 'trg ngoại thương'],
  },
  {
    name: 'ĐH Công Thương TP.HCM (HUIT)',
    shortName: 'HUIT',
    district: 'Tân Phú',
    province: 'Hồ Chí Minh',
    latitude: 10.8063,
    longitude: 106.6286,
    radiusKm: 2.5,
    keywords: ['huit', 'công thương', 'cong thuong', 'đh công thương', 'trg công thương'],
  },
  {
    name: 'ĐH Khoa Học Tự Nhiên (HCMUS)',
    shortName: 'HCMUS',
    district: 'Quận 5',
    province: 'Hồ Chí Minh',
    latitude: 10.7628,
    longitude: 106.6825,
    radiusKm: 2.5,
    keywords: ['khtn', 'khoa học tự nhiên', 'khoa hoc tu nhien', 'hcmus', 'trg khtn'],
  },
  {
    name: 'ĐH Sư Phạm TP.HCM (HCMUE)',
    shortName: 'HCMUE',
    district: 'Quận 5',
    province: 'Hồ Chí Minh',
    latitude: 10.7607,
    longitude: 106.6823,
    radiusKm: 2.5,
    keywords: ['sư phạm tp.hcm', 'su pham tp.hcm', 'hcmue', 'đh sư phạm', 'trg sư phạm'],
  },
  {
    name: 'ĐH Tôn Đức Thắng / RMIT',
    shortName: 'TDTU',
    district: 'Quận 7',
    province: 'Hồ Chí Minh',
    latitude: 10.7327,
    longitude: 106.6993,
    radiusKm: 3.0,
    keywords: ['tôn đức thắng', 'ton duc thang', 'tdtu', 'rmit', 'trg tôn đức thắng'],
  },
  {
    name: 'Khu Đô Thị ĐHQG TP.HCM (Làng Đại Học)',
    shortName: 'VNUHCM',
    district: 'Thủ Đức',
    province: 'Hồ Chí Minh',
    latitude: 10.8753,
    longitude: 106.7997,
    radiusKm: 3.5,
    keywords: ['làng đại học', 'lang dai hoc', 'đhqg', 'dhqg', 'quốc gia tp.hcm', 'uit', 'uel', 'khoa học xã hội nhân văn'],
  },
  {
    name: 'ĐH Y Dược TP.HCM',
    shortName: 'UMP',
    district: 'Quận 5',
    province: 'Hồ Chí Minh',
    latitude: 10.7554,
    longitude: 106.6612,
    radiusKm: 2.5,
    keywords: ['y dược', 'y duoc', 'ump', 'đh y dược', 'trg y', 'đh y'],
  },
  {
    name: 'ĐH Sư Phạm Kỹ Thuật TP.HCM (HCMUTE)',
    shortName: 'HCMUTE',
    district: 'Thủ Đức',
    province: 'Hồ Chí Minh',
    latitude: 10.8509,
    longitude: 106.7719,
    radiusKm: 2.5,
    keywords: ['sư phạm kỹ thuật', 'su pham ky thuat', 'hcmute', 'spkt', 'trg sư phạm kỹ thuật'],
  },

  // Hà Nội
  {
    name: 'ĐH Quốc Gia Hà Nội / Sư Phạm Hà Nội',
    shortName: 'VNUHN',
    district: 'Cầu Giấy',
    province: 'Hà Nội',
    latitude: 21.0371,
    longitude: 105.7825,
    radiusKm: 2.5,
    keywords: ['quốc gia hà nội', 'đh quốc gia hà nội', 'sư phạm hà nội', 'vnu'],
  },
  {
    name: 'Bách Khoa / Kinh Tế Quốc Dân Hà Nội',
    shortName: 'HUST_NEU',
    district: 'Hai Bà Trưng',
    province: 'Hà Nội',
    latitude: 21.0044,
    longitude: 105.8433,
    radiusKm: 2.5,
    keywords: ['bách khoa hà nội', 'kinh tế quốc dân', 'neu', 'hust', 'xây dựng'],
  },
  {
    name: 'Học Viện Tài Chính / Mỏ Địa Chất',
    shortName: 'AOF',
    district: 'Bắc Từ Liêm',
    province: 'Hà Nội',
    latitude: 21.0717,
    longitude: 105.7766,
    radiusKm: 2.5,
    keywords: ['tài chính', 'học viện tài chính', 'mỏ địa chất', 'aof'],
  },
  {
    name: 'ĐH Hoa Lư (Ninh Bình)',
    shortName: 'HLU',
    district: 'Thành phố Ninh Bình',
    province: 'Ninh Bình',
    latitude: 20.2520,
    longitude: 105.9740,
    radiusKm: 6.0,
    keywords: ['hoa lư', 'hoa lu', 'đại học hoa lư', 'dai hoc hoa lu', 'đh hoa lư', 'dh hoa lu', 'trường đại học hoa lư'],
  },
];

export interface ProvinceEntity {
  name: string;
  keywords: string[];
}

export const VIETNAM_PROVINCES: ProvinceEntity[] = [
  // 5 Thành phố trực thuộc Trung ương
  { name: 'Hồ Chí Minh', keywords: ['hồ chí minh', 'ho chi minh', 'hcm', 'tphcm', 'tp hcm', 'tp.hcm', 'sài gòn', 'sai gon'] },
  { name: 'Hà Nội', keywords: ['hà nội', 'ha noi', 'hn'] },
  { name: 'Đà Nẵng', keywords: ['đà nẵng', 'da nang', 'đn', 'dn'] },
  { name: 'Hải Phòng', keywords: ['hải phòng', 'hai phong', 'hp'] },
  { name: 'Cần Thơ', keywords: ['cần thơ', 'can tho', 'ct'] },

  // Vùng Đồng bằng sông Hồng & Đông Bắc Bộ
  { name: 'Bắc Ninh', keywords: ['bắc ninh', 'bac ninh', 'bn', 'từ sơn', 'tu son', 'quế võ', 'que vo', 'yên phong', 'yen phong'] },
  { name: 'Quảng Ninh', keywords: ['quảng ninh', 'quang ninh', 'qn', 'hạ long', 'ha long', 'cẩm phả', 'cam pha', 'uông bí', 'uong bi'] },
  { name: 'Hải Dương', keywords: ['hải dương', 'hai duong', 'hd'] },
  { name: 'Hưng Yên', keywords: ['hưng yên', 'hung yen', 'hy'] },
  { name: 'Hà Nam', keywords: ['hà nam', 'ha nam', 'phủ lý', 'phu ly'] },
  { name: 'Nam Định', keywords: ['nam định', 'nam dinh', 'nd'] },
  { name: 'Thái Bình', keywords: ['thái bình', 'thai binh', 'tb'] },
  { name: 'Ninh Bình', keywords: ['ninh bình', 'ninh binh', 'nb'] },
  { name: 'Vĩnh Phúc', keywords: ['vĩnh phúc', 'vinh phuc', 'vp', 'vĩnh yên', 'vinh yen', 'phúc yên', 'phuc yen'] },
  { name: 'Bắc Giang', keywords: ['bắc giang', 'bac giang', 'bg'] },
  { name: 'Bắc Kạn', keywords: ['bắc kạn', 'bac kan', 'bk'] },
  { name: 'Cao Bằng', keywords: ['cao bằng', 'cao bang', 'cb'] },
  { name: 'Hà Giang', keywords: ['hà giang', 'ha giang', 'hg'] },
  { name: 'Lạng Sơn', keywords: ['lạng sơn', 'lang son', 'ls'] },
  { name: 'Phú Thọ', keywords: ['phú thọ', 'phu tho', 'việt trì', 'viet tri'] },
  { name: 'Thái Nguyên', keywords: ['thái nguyên', 'thai nguyen', 'tn'] },
  { name: 'Tuyên Quang', keywords: ['tuyên quang', 'tuyen quang', 'tq'] },

  // Vùng Tây Bắc Bộ
  { name: 'Lào Cai', keywords: ['lào cai', 'lao cai', 'lc', 'sa pa', 'sapa'] },
  { name: 'Yên Bái', keywords: ['yên bái', 'yen bai', 'yb'] },
  { name: 'Điện Biên', keywords: ['điện biên', 'dien bien', 'đb', 'db'] },
  { name: 'Hòa Bình', keywords: ['hòa bình', 'hoa binh', 'hb'] },
  { name: 'Lai Châu', keywords: ['lai châu', 'lai chau'] },
  { name: 'Sơn La', keywords: ['sơn la', 'son la', 'mộc châu', 'moc chau'] },

  // Vùng Bắc Trung Bộ
  { name: 'Thanh Hóa', keywords: ['thanh hóa', 'thanh hoa', 'th', 'sầm sơn', 'sam son'] },
  { name: 'Nghệ An', keywords: ['nghệ an', 'nghe an', 'na', 'tp vinh', 'thành phố vinh'] },
  { name: 'Hà Tĩnh', keywords: ['hà tĩnh', 'ha tinh', 'ht'] },
  { name: 'Quảng Bình', keywords: ['quảng bình', 'quang binh', 'qb', 'đồng hới', 'dong hoi'] },
  { name: 'Quảng Trị', keywords: ['quảng trị', 'quang tri', 'qt', 'đông hà', 'dong ha'] },
  { name: 'Thừa Thiên Huế', keywords: ['thừa thiên huế', 'thua thien hue', 'huế', 'hue', 'tth'] },

  // Vùng Nam Trung Bộ & Tây Nguyên
  { name: 'Quảng Nam', keywords: ['quảng nam', 'quang nam', 'hội an', 'hoi an', 'tam kỳ', 'tam ky'] },
  { name: 'Quảng Ngãi', keywords: ['quảng ngãi', 'quang ngai'] },
  { name: 'Bình Định', keywords: ['bình định', 'binh dinh', 'quy nhơn', 'quy nhon'] },
  { name: 'Phú Yên', keywords: ['phú yên', 'phu yen', 'tuy hòa', 'tuy hoa'] },
  { name: 'Khánh Hòa', keywords: ['khánh hòa', 'khanh hoa', 'nha trang', 'cam ranh'] },
  { name: 'Ninh Thuận', keywords: ['ninh thuận', 'ninh thuan', 'phan rang', 'tháp chàm'] },
  { name: 'Bình Thuận', keywords: ['bình thuận', 'binh thuan', 'phan thiết', 'phan thiet'] },
  { name: 'Kon Tum', keywords: ['kon tum', 'kontum'] },
  { name: 'Gia Lai', keywords: ['gia lai', 'pleiku'] },
  { name: 'Đắk Lắk', keywords: ['đắk lắk', 'dak lak', 'đắc lắc', 'dac lac', 'buôn ma thuột', 'bmt'] },
  { name: 'Đắk Nông', keywords: ['đắk nông', 'dak nong', 'đắc nông', 'dac nong'] },
  { name: 'Lâm Đồng', keywords: ['lâm đồng', 'lam dong', 'đà lạt', 'da lat', 'bảo lộc', 'bao loc'] },

  // Vùng Đông Nam Bộ
  { name: 'Bình Dương', keywords: ['bình dương', 'binh duong', 'bd', 'thủ dầu một', 'thu dau mot', 'dĩ an', 'di an', 'thuận an', 'thuan an', 'bến cát', 'ben cat', 'tân uyên', 'tan uyen'] },
  { name: 'Đồng Nai', keywords: ['đồng nai', 'dong nai', 'đn', 'biên hòa', 'bien hoa', 'long khánh', 'nhơn trạch', 'long thành'] },
  { name: 'Bà Rịa - Vũng Tàu', keywords: ['vũng tàu', 'vung tau', 'bà rịa', 'ba ria', 'vt', 'phú mỹ'] },
  { name: 'Bình Phước', keywords: ['bình phước', 'binh phuoc', 'đồng xoài', 'dong xoai'] },
  { name: 'Tây Ninh', keywords: ['tây ninh', 'tay ninh'] },

  // Vùng Đồng bằng sông Cửu Long (Tây Nam Bộ)
  { name: 'An Giang', keywords: ['an giang', 'long xuyên', 'long xuyen', 'châu đốc', 'chau doc'] },
  { name: 'Bạc Liêu', keywords: ['bạc liêu', 'bac lieu'] },
  { name: 'Bến Tre', keywords: ['bến tre', 'ben tre'] },
  { name: 'Cà Mau', keywords: ['cà mau', 'ca mau'] },
  { name: 'Đồng Tháp', keywords: ['đồng tháp', 'dong thap', 'cao lãnh', 'sa đéc'] },
  { name: 'Hậu Giang', keywords: ['hậu giang', 'hau giang', 'vị thanh', 'ngã bảy'] },
  { name: 'Kiên Giang', keywords: ['kiên giang', 'kien giang', 'rạch giá', 'rach gia', 'phú quốc', 'phu quoc'] },
  { name: 'Long An', keywords: ['long an', 'tân an', 'tan an', 'bến lức', 'đức hòa'] },
  { name: 'Sóc Trăng', keywords: ['sóc trăng', 'soc trang'] },
  { name: 'Tiền Giang', keywords: ['tiền giang', 'tien giang', 'mỹ tho', 'my tho'] },
  { name: 'Trà Vinh', keywords: ['trà vinh', 'tra vinh'] },
  { name: 'Vĩnh Long', keywords: ['vĩnh long', 'vinh long'] },
];

