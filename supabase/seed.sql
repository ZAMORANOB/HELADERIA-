-- ============================================================
--  HELADERÍA CREMOSA · Catálogo de ejemplo
--  Ejecuta después de schema.sql. Solo inserta si la tabla está vacía.
-- ============================================================

do $$
begin
  if not exists (select 1 from public.productos) then
    insert into public.productos
      (nombre, categoria, descripcion, ingredientes, precio, costo, stock, stock_minimo, emoji)
    values
      ('Cono Vainilla', 'Clásicos',
       'Nuestra receta más pedida: cremosa, suave y con un aroma inconfundible.',
       'Leche entera, crema, vainilla de Madagascar, azúcar y cono artesanal.',
       12.00, 4.50, 40, 8, '🍦'),

      ('Cono Chocolate', 'Clásicos',
       'Chocolate belga derretido en una base extra cremosa. Para los amantes del cacao.',
       'Leche, crema, cacao belga 70%, azúcar y cono artesanal.',
       12.00, 4.80, 36, 8, '🍫'),

      ('Copa Fresa & Crema', 'Copas',
       'Fresas frescas de temporada con crema batida y nuestro helado de vainilla.',
       'Fresas frescas, leche, crema, azúcar, vainilla y sirope de fresa.',
       18.00, 7.00, 25, 6, '🍓'),

      ('Copa Dulce de Leche', 'Copas',
       'Dulce de leche artesanal, nueces tostadas y una lluvia de chocolate.',
       'Leche, crema, dulce de leche, nueces, cacao y azúcar.',
       18.00, 7.20, 22, 6, '🍮'),

      ('Limón & Menta', 'Clásicos',
       'Refrescante, cítrico y ligero. El favorito de los días calurosos.',
       'Leche, crema, jugo de limón, hojas de menta fresca y azúcar.',
       14.00, 5.00, 18, 6, '🍋'),

      ('Brownie Explosión', 'Especiales',
       'Helado de chocolate con trozos de brownie, salsa caliente y chispas.',
       'Leche, crema, cacao, brownie de chocolate, chispas y salsa de chocolate.',
       24.00, 10.00, 15, 4, '🧁'),

      ('Banana Split', 'Especiales',
       'Plátano, tres bolas de helado, crema, cereza y salsa de chocolate.',
       'Plátano, helado de vainilla, fresa y chocolate, crema, cereza y salsa.',
       26.00, 11.00, 12, 4, '🍌'),

      ('Malteada de Oreo', 'Bebidas',
       'Batido espeso de vainilla con galletas Oreo y crema batida.',
       'Leche, helado de vainilla, galletas Oreo, crema batida y azúcar.',
       20.00, 8.00, 20, 5, '🥤'),

      ('Affogato', 'Bebidas',
       'Una bola de vainilla ahogada en espresso caliente. Contraste perfecto.',
       'Helado de vainilla, espresso doble y cacao espolvoreado.',
       22.00, 8.50, 10, 4, '☕'),

      ('Paleta Maracuyá', 'Clásicos',
       'Paleta de agua 100% fruta, ácida y refrescante. Sin lácteos.',
       'Pulpa de maracuyá, agua, azúcar y cáscara de limón.',
       8.00, 3.00, 50, 10, '🍧'),

      ('Torta Helada (porción)', 'Copas',
       'Capas de bizcocho, helado de vainilla y fresa, cubierta de crema.',
       'Bizcocho, leche, crema, fresas, vainilla y azúcar.',
       19.00, 7.50, 10, 4, '🍰'),

      ('Arcoíris Infantil', 'Especiales',
       'Tres bolas de colores, chispas y galleta. El favorito de los más pequeños.',
       'Leche, crema, colorantes naturales, chispas y galleta.',
       16.00, 6.00, 20, 5, '🌈');
  end if;
end $$;
