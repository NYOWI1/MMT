insert into restaurant_tables(number) select generate_series(1,8) on conflict do nothing;
insert into categories values(1,'Rice & noodles'),(2,'Drinks'),(3,'Sides') on conflict do nothing;
insert into menu_items(id,category_id,name,description,price_satang,photo_path)
select seed.* from (values
(1,1,'Wok-fried rice','Jasmine rice tossed with egg and scallions in a hot wok.',8000,'/food/0.webp'),
(2,1,'Pad Thai','Rice noodles with tamarind, peanuts and fresh lime.',9000,'/food/1.webp'),
(3,2,'Thai iced tea','Black tea poured over ice with condensed milk.',4000,'/food/3.webp'),
(4,3,'Spring rolls','Crisp vegetable rolls with sweet chilli dipping sauce.',6000,'/food/6.webp'),
(5,1,'Pad see ew','Wide rice noodles, dark soy and Chinese broccoli.',8500,'/food/2.webp'),
(6,2,'Lime soda','Fresh lime, soda water and crushed ice.',4500,'/food/4.webp'),
(7,3,'Chicken satay','Grilled chicken skewers with peanut sauce.',7500,'/food/7.webp'),
(8,2,'Still water','Chilled drinking water.',2000,'/food/5.webp'),
(9,3,'Cucumber salad','Cucumber and red onion in a tangy dressing.',4500,'/food/8.webp')
) as seed(id,category_id,name,description,price_satang,photo_path)
where not exists(select 1 from menu_items m where m.id=seed.id)
  and exists(select 1 from categories c where c.id=seed.category_id and not c.archived)
on conflict do nothing;
